// Changes the composed files of a project, such as when an `add` moves shared
// code out of a file. The edits of the person go with the code that they are
// in.
import { posix } from "node:path";
import { diff3Merge } from "node-diff3";
import type { Failure } from "./api.ts";
import { findBrokenCode, findDoubledNames, getExports } from "./check-files.ts";
import { joinPieces } from "./compose/compose.ts";
import type { ComposedPiece, Whole } from "./compose/compose.ts";
import type { Formatter } from "./format.ts";
import {
  createImportGraph,
  findImportLoop,
  getStem,
  leadsTo,
} from "./import-graph.ts";
import {
  getImportedNames,
  getLinkedNames,
  mergeHead,
  printReexports,
} from "./merge-imports.ts";
import {
  countChangedLines,
  findEdits,
  findLine,
  mergeTexts,
  readText,
  replaceUnedited,
  writeText,
} from "./merge.ts";
import type { FileText, Side } from "./merge.ts";
import { getDeclaredNames, keepOrder, placeOwnCode } from "./own-code.ts";
import type { NewBlock, NewBlocks } from "./own-code.ts";
import type { Conflict, Result } from "./protocol.ts";
import { isSameCode } from "./same-code.ts";
import {
  addNamedExport,
  getUsedNames,
  hasExport,
  removeExport,
  splitCode,
  trySplitCode,
} from "./split-code.ts";
import type { CodeBlock, ImportedName, SplitCode } from "./split-code.ts";

/** Our files, as a project without an edit has them. */
export interface PlacedFiles {
  /** By the path from the project folder. */
  texts: Record<string, string>;
  /** The pieces of each file, in the order of its text. */
  pieces: Record<string, ComposedPiece[]>;
}

/** What `add` does with edited code that it has to take apart. */
export type EditedAnswer = "keep" | "split";

/** A style recipe that the person edited, and that would come apart. */
export interface EditedCode {
  /** Such as `button`. */
  name: string;
  path: string;
  changedLines: number;
  /** Whether the edit still has a place when the shared code moves out. */
  fits: boolean;
}

export interface ChangeFilesParams {
  base: PlacedFiles;
  /** Composes the files after the change. */
  getNext: (whole: Whole) => Promise<PlacedFiles>;
  /** The style recipes that stay whole already. */
  whole: Whole;
  /** The files of `base` that the project has, by their paths. */
  mine: Map<string, string>;
  /** How the files of the project import ours, such as `@/components/ui`. */
  importPath?: string;
  /** All forms that our files can have in the project. */
  forms: Formatter[];
  answer?: EditedAnswer;
  /**
   * Only for another version, where our new code can touch the lines of an
   * edit. Returns the side of each file with a conflict, by its path. A file
   * without a side keeps the lines of the person, and nobody writes the plan.
   */
  chooseSides?: (conflicts: Conflict[]) => Result<Map<string, Side>>;
  /**
   * The code of components that the person can no longer get, in the order of
   * the new files. Each file has all that it needs, so that no later change of
   * ours breaks it.
   */
  left?: LeftCode[];
  /** The keys of the code in `base` that a piece of it uses. */
  getUses?: (key: string) => string[];
  /** The keys of the rules in `base` that a text uses, such as by a class. */
  getStyles?: (text: string) => string[];
}

/** Code of ours that belongs to the person from now on. */
export interface LeftCode {
  /** The key of the piece in `base`. */
  key: string;
  /** The file that gets it, which the change does not have any more. */
  path: string;
  component: string;
  /**
   * Whether the new version does not have the component at all. The person then
   * keeps it with an edit, when they choose their side.
   */
  isGone?: boolean;
  /** Whether the app imports it. Then it also stays without an edit. */
  isUsed?: boolean;
}

export interface ChangedFile {
  path: string;
  /** Null when the file goes away. */
  text: string | null;
  /** Null for a new file, which has no format of the project yet. */
  before: string | null;
}

export interface FileChanges {
  files: ChangedFile[];
  whole: Whole;
  /** The edited style recipes that stay whole, and the ones that came apart. */
  kept: EditedCode[];
  split: EditedCode[];
  /** The files that keep an edit of the person. */
  editedPaths: string[];
  /** The files in which only the format was not ours. They have ours now. */
  formatPaths: string[];
  /**
   * The helpers that the new version does not have, but that stay because the
   * person changed them.
   */
  goneHelpers: Pick<EditedCode, "name" | "path">[];
  /**
   * What the person has in place of a helper or of an import of ours. Our code
   * that used it has another file now, and uses the one in `home`.
   */
  unusedNames: { name: string; path: string; home: string }[];
  /** As in `Plan.conflicts`. */
  conflicts: Conflict[];
}

export type ChangeResult =
  | { ok: true; value: FileChanges }
  | { ok: false; edited: EditedCode[] }
  | { ok: false; failure: Failure };

type Format = (text: string) => Promise<string>;

/** An edited file of the project. */
interface EditedFile {
  path: string;
  file: FileText;
  format: Format;
  /** Whether the whole file has the form of its formatter. */
  isFormatted: boolean;
  base: SplitCode;
  mine: SplitCode;
  /** The code of the person that is in no file of ours. */
  own: OwnBlock[];
}

interface OwnBlock extends CodeBlock {
  /** The key of our piece above it. */
  after?: string;
}

/** A piece in a file that the person edited. */
interface PieceState {
  key: string;
  path: string;
  piece: ComposedPiece;
  /** Our text, in the form of the file. */
  base: string;
  /** Undefined when the person deleted it. */
  mine?: string;
  isEdited: boolean;
}

interface PieceConflict extends ReturnType<typeof mergeTexts> {
  state: PieceState;
}

interface MergeStatementsParams {
  path: string;
  mine: string;
  base: string;
  next: string;
}

/**
 * Merges a statement of ours. A conflict can have only one tag of an element,
 * and then a side has the tags of two. Such a side is no code, so the texts of
 * both sides are the ones of before, without a merge.
 */
function mergeStatements({ path, mine, base, next }: MergeStatementsParams) {
  const merge = mergeTexts(mine, base, next);
  const texts = Object.values(merge.texts);
  if (texts.every((text) => trySplitCode(path, text))) return merge;
  return mergeTexts(mine, "", next);
}

/** Whether other files can import the name from these statements. */
function exportsName(blocks: CodeBlock[] = [], name: string) {
  const exported = getExports(blocks);
  if (exported.has(name)) return true;
  // All names of another module do not have the ones of this file.
  return exported.has("*") && !blocks.some(({ names }) => names.includes(name));
}

/** A comment can name a style recipe that has another name now. */
function getCode(text: string) {
  return removeExport(text)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .trim();
}

/**
 * Lines with one class each. A formatter puts a short list on one line, and a
 * merge of lines would then see a new class as a change of the whole list.
 */
function getClassLines(text: string) {
  return text.split("\n").flatMap((line) => {
    const [, indent = "", start = "", list, end = ""] =
      /^(\s*)([^"'[\]]*\[)((?:"[^"]*"|'[^']*')(?:, (?:"[^"]*"|'[^']*'))*)(\].*)$/.exec(
        line,
      ) ?? [];
    if (!list) return [line];
    const classes = list.split(/(?<=["']), (?=["'])/);
    return [
      `${indent}${start}`,
      ...classes.map((item) => `${indent}  ${item},`),
      `${indent}${end}`,
    ];
  });
}

/** Brings an edit into our new text, or returns nothing without a place. */
function mergeEdit({ mine = "", base }: PieceState, next: string) {
  const [first, second, third] = [mine, base, next].map((text) =>
    getClassLines(removeExport(text)),
  );
  if (!first || !second || !third) return;
  // When a person deleted the lines that move out, both sides look the same,
  // but the moved lines would still count. So this edit has no place either.
  const options = { excludeFalseConflicts: false };
  const regions = diff3Merge(first, second, third, options);
  if (regions.some(({ conflict }) => conflict)) return;
  return regions.flatMap(({ ok }) => ok ?? []).join("\n");
}

/** The pieces of a file by the ids that `splitCode` gives them. */
function getPieceIds(path: string, pieces: ComposedPiece[]) {
  const { blocks } = splitCode(path, joinPieces(pieces));
  if (blocks.length !== pieces.length) {
    throw new Error(`Nobody can split ${path} into its pieces`);
  }
  return new Map(
    blocks.flatMap(({ id }, index) => {
      const piece = pieces[index];
      return piece ? [[id, piece] as const] : [];
    }),
  );
}

/** A style recipe that `ariakit.json` must keep as it is. */
function addWhole(whole: Whole, { key, merged = [] }: ComposedPiece): Whole {
  return { ...whole, [key]: [...merged].sort() };
}

function getPiecesByKey({ pieces }: PlacedFiles) {
  return new Map(
    Object.entries(pieces).flatMap(([path, list]) =>
      list.map((piece) => [piece.key, { path, piece }] as const),
    ),
  );
}

export async function changeFiles({
  base,
  getNext,
  whole: wholeBefore,
  mine,
  importPath,
  forms,
  answer,
  chooseSides,
  left = [],
  getUses = () => [],
  getStyles = () => [],
}: ChangeFilesParams): Promise<ChangeResult> {
  let whole = wholeBefore;
  let next = await getNext(whole);

  const getForm = (path: string, form?: Formatter): Format => {
    const cache = new Map<string, Promise<string>>();
    return (text) => {
      const result =
        cache.get(text) ??
        (async () => readText((await form?.format(path, text)) ?? text).text)();
      cache.set(text, result);
      return result;
    };
  };

  /**
   * Finds the form in which the fewest lines of the file are not ours. When
   * more than one have the same number, the first one counts, which is the one
   * that `add` writes.
   */
  const findForm = async (path: string, text: string) => {
    let format = getForm(path);
    let least = Number.POSITIVE_INFINITY;
    for (const form of [...forms, undefined]) {
      const current = getForm(path, form);
      const count = countChangedLines(
        text,
        await current(base.texts[path] ?? ""),
      );
      if (count >= least) continue;
      format = current;
      least = count;
    }
    return format;
  };

  const openFile = async (path: string, raw: string): Promise<EditedFile> => {
    const file = readText(raw);
    const format = await findForm(path, file.text);
    const ids = getPieceIds(path, base.pieces[path] ?? []);
    const code = splitCode(path, file.text);
    const own: OwnBlock[] = [];
    let after: string | undefined;
    for (const block of code.blocks) {
      const piece = ids.get(block.id);
      if (piece) {
        after = piece.key;
      } else {
        own.push({ ...block, after });
      }
    }
    return {
      path,
      file,
      format,
      isFormatted: (await format(file.text)) === file.text,
      base: splitCode(path, await format(base.texts[path] ?? "")),
      mine: code,
      own,
    };
  };

  const results = new Map<string, ChangedFile>();
  const formatPaths = new Set<string>();
  const editedFiles = new Map<string, EditedFile>();
  const states = new Map<string, PieceState>();

  const readState = (file: EditedFile) => {
    const { path } = file;
    const baseTexts = new Map(
      file.base.blocks.map(({ id, text }) => [id, text]),
    );
    const mineTexts = new Map(
      file.mine.blocks.map(({ id, text }) => [id, text]),
    );
    for (const [id, piece] of getPieceIds(path, base.pieces[path] ?? [])) {
      const baseText = baseTexts.get(id) ?? piece.text;
      const text = mineTexts.get(id);
      // Whether a name has an export depends on its users, so it is no edit.
      const isSame =
        text != null &&
        (removeExport(text) === removeExport(baseText) ||
          // Without a formatter that we know, each line can look like an edit.
          (!forms.length && isSameCode(path, text, baseText)));
      states.set(piece.key, {
        key: piece.key,
        path,
        piece,
        base: baseText,
        mine: text,
        isEdited: !isSame,
      });
    }
  };

  /** Our file of before that an import in this file of a person leads to. */
  const findImportedFile = (name: ImportedName, importer: string) =>
    Object.keys(base.pieces).find(
      (path) =>
        !path.endsWith(".css") &&
        leadsTo({ from: name.from, importer, path, importPath }) &&
        base.pieces[path]?.some((piece) => piece.name === name.imported),
    );

  /**
   * Whether the code of the person uses a name that has another file now, or
   * that its file would not export any more.
   */
  const importsMovedCode = (code: SplitCode, path: string) => {
    const pieces = getPiecesByKey(next);
    return getLinkedNames(code).some((name) => {
      const file = findImportedFile(name, path);
      const piece = base.pieces[file ?? ""]?.find(
        (piece) => piece.name === name.imported,
      );
      if (!piece) return false;
      const found = pieces.get(piece.key);
      // Our own files can need an export no longer.
      return found?.path !== file || !found?.piece.isExported;
    });
  };

  /** The code of the person, or nothing when it has a syntax error. */
  const readMine = (path: string) =>
    trySplitCode(path, readText(mine.get(path) ?? "").text);

  /**
   * The names that our files import from each one after the change. A person
   * can take a name of ours away, together with each import of it.
   */
  const findNeededExports = () => {
    const needed = new Map<string, Set<string>>();
    const paths = Object.keys(next.texts).filter(
      (path) => !path.endsWith(".css"),
    );
    const getNames = (importer: string, code: SplitCode) =>
      getLinkedNames(code).flatMap((name) => {
        const { from } = name;
        const target = paths.find((path) => {
          if (getStem(path) !== getStem(from)) return false;
          return leadsTo({ from, importer, path, importPath });
        });
        return target ? { target, name: name.imported } : [];
      });
    for (const path of paths) {
      const names = getNames(path, splitCode(path, next.texts[path] ?? ""));
      const code = mine.has(path) ? readMine(path) : undefined;
      const mineNames = code && getNames(path, code);
      const baseNames = getNames(path, splitCode(path, base.texts[path] ?? ""));
      const has = (list: typeof names, item: (typeof names)[number]) =>
        list.some(
          ({ target, name }) => target === item.target && name === item.name,
        );
      for (const item of names) {
        const isTakenAway =
          mineNames && has(baseNames, item) && !has(mineNames, item);
        if (isTakenAway) continue;
        const list = needed.get(item.target) ?? new Set();
        needed.set(item.target, list.add(item.name));
      }
    }
    return needed;
  };

  /** Whether an edited file must change although our text of it does not. */
  const mustOpen = (path: string, neededExports: Map<string, Set<string>>) => {
    if (path.endsWith(".css")) return false;
    const code = readMine(path);
    // Nothing of ours changes in a broken file, so it can stay as it is.
    if (!code) return false;
    const names = [...(neededExports.get(path) ?? [])];
    return (
      names.some((name) => !exportsName(code.blocks, name)) ||
      importsMovedCode(code, path)
    );
  };

  /**
   * Reads the files that change, until no other edited one is left. What stays
   * whole can change more files.
   */
  const readChangedFiles = async () => {
    const neededExports = findNeededExports();
    const readFile = async (path: string, raw: string) => {
      const [baseText = "", nextText] = [base.texts[path], next.texts[path]];
      if (baseText === nextText && !mustOpen(path, neededExports)) return {};
      const newText = await replaceUnedited({
        path,
        mine: raw,
        base: baseText,
        next: nextText ?? "",
        formatters: forms,
      });
      if (newText != null) {
        const text = nextText == null ? null : newText;
        return { result: { path, text, before: raw } };
      }
      const isOnlyFormat =
        !forms.length && isSameCode(path, readText(raw).text, baseText);
      if (!isOnlyFormat) return { file: await openFile(path, raw) };
      const text = nextText == null ? null : writeText(nextText, readText(raw));
      return { result: { path, text, before: raw }, hasOtherFormat: true };
    };
    // In parallel, because each text can start a process. After an error, no
    // process may still run.
    const paths = [...mine].filter(([path]) => !editedFiles.has(path));
    const changes = await Promise.allSettled(
      paths.map(async ([path, raw]) => ({
        path,
        ...(await readFile(path, raw)),
      })),
    );
    for (const change of changes) {
      if (change.status === "rejected") throw change.reason;
      const { path, result, hasOtherFormat, file } = change.value;
      results.delete(path);
      if (result) {
        results.set(path, result);
      }
      if (hasOtherFormat) {
        formatPaths.add(path);
      }
      if (file) {
        editedFiles.set(path, file);
        readState(file);
      }
    }
  };

  /** Our new text of a piece, in the form of the file that it was in. */
  const getNextText = async ({ key, path }: PieceState) => {
    const found = getPiecesByKey(next).get(key);
    if (!found) return;
    const { format = getForm(path) } = editedFiles.get(path) ?? {};
    const text = await format(next.texts[found.path] ?? "");
    const { blocks } = splitCode(found.path, text);
    const ids = getPieceIds(found.path, next.pieces[found.path] ?? []);
    const id = [...ids].find(([, piece]) => piece.key === key)?.[0];
    const block = blocks.find((block) => block.id === id);
    return { ...found, text: block?.text ?? found.piece.text };
  };

  /** The names of the person in a file, from their code or their imports. */
  const getOwnNames = ({ path, own, base: baseCode, mine }: EditedFile) => {
    const baseImports = getImportedNames(baseCode.head);
    const isOurs = (name: ImportedName) =>
      !!findImportedFile(name, path) ||
      baseImports.some(
        ({ local, from }) => local === name.local && from === name.from,
      );
    const names = new Map<string, ImportedName | null>();
    for (const name of getImportedNames(mine.head)) {
      if (isOurs(name)) continue;
      names.set(name.local, name);
    }
    for (const name of own.flatMap(({ names }) => names)) {
      names.set(name, null);
    }
    return names;
  };

  /** The names that were ours in a file, and that the person has now. */
  const findReplacedNames = (file: EditedFile) => {
    if (file.path.endsWith(".css")) return new Set<string>();
    const ours = new Set([
      ...(base.pieces[file.path] ?? []).map(({ name }) => name),
      ...getImportedNames(file.base.head).map(({ local }) => local),
    ]);
    return ours.intersection(getOwnNames(file));
  };

  /**
   * Finds a file in which our new code needs names that the person has for
   * something else. `staying` has our old names that stay there.
   */
  const findTakenNames = (staying: Map<string, Set<string>>) => {
    const neededExports = findNeededExports();
    for (const [path, file] of editedFiles) {
      if (path.endsWith(".css")) continue;
      const replaced = findReplacedNames(file);
      const ownNames = getOwnNames(file);
      // Another file of ours cannot import what is not ours here any more.
      const isMissing = (name: string) =>
        replaced.has(name) &&
        !!neededExports.get(path)?.has(name) &&
        !exportsName(file.own, name);
      const getNames = (pieces: ComposedPiece[] = []) =>
        pieces.map(({ name }) => name);
      const newNames = getNames(next.pieces[path]);
      const newImports = getImportedNames(
        splitCode(path, next.texts[path] ?? "").head,
      );
      const before = new Set([
        ...getNames(base.pieces[path]),
        ...getImportedNames(file.base.head).map(({ local }) => local),
      ]);
      const isTaken = (name: string, imported?: ImportedName) => {
        if (staying.get(path)?.has(name)) return true;
        if (before.has(name)) return isMissing(name);
        const own = ownNames.get(name);
        return own ? own.from !== imported?.from : ownNames.has(name);
      };
      const names = [
        ...newNames.filter((name) => isTaken(name)),
        ...newImports.flatMap((name) =>
          isTaken(name.local, name) ? name.local : [],
        ),
      ];
      if (names.length) return { path, names: [...new Set(names)] };
    }
    return;
  };

  const getEditedCode = (state: PieceState, fits: boolean): EditedCode => ({
    name: state.piece.name,
    path: state.path,
    changedLines: Math.max(
      1,
      Math.ceil(
        countChangedLines(
          removeExport(state.base),
          removeExport(state.mine ?? ""),
        ) / 2,
      ),
    ),
    fits,
  });

  // The new texts of the pieces with an edit that our change also touches.
  let mergedTexts = new Map<string, string>();
  const keptKeys = new Set<string>();
  const edited = new Map<string, EditedCode>();
  /** The merges with a conflict, by the key of the piece. */
  let conflicts = new Map<string, PieceConflict>();
  let isAsked = false;
  for (;;) {
    await readChangedFiles();
    mergedTexts = new Map();
    conflicts = new Map();
    const newWhole: ComposedPiece[] = [];
    for (const state of states.values()) {
      if (!state.isEdited || state.mine == null) continue;
      if (
        left.some(({ key, path }) => key === state.key && path === state.path)
      )
        continue;
      const after = await getNextText(state);
      const { piece, key } = state;
      if (!after) {
        // It would merge into another one now, and the edit has no place there.
        if (piece.isRecipe && !whole[key]) {
          newWhole.push(piece);
        } else if (chooseSides) {
          // The new version does not have this code any more.
          const parts = [{ line: 1, mine: state.mine, new: "" }];
          const texts = { mine: state.mine, new: "" };
          conflicts.set(key, { state, parts, texts });
        }
        continue;
      }
      // A new version can also have a better comment.
      const getText = chooseSides ? removeExport : getCode;
      if (getText(after.piece.text) === getText(piece.text)) continue;
      if (chooseSides) {
        const isMoved = piece.merged?.some(
          (key) => !after.piece.merged?.includes(key),
        );
        const texts = [state.mine, state.base, after.text].map(removeExport);
        const [first = "", second = "", third = ""] = texts;
        const merge = mergeStatements({
          path: state.path,
          mine: first,
          base: second,
          next: third,
        });
        const hasPlace = merge.parts.length > 0 || mergeEdit(state, after.text);
        if (piece.isRecipe && isMoved && !whole[key] && hasPlace == null) {
          newWhole.push(piece);
          continue;
        }
        mergedTexts.set(key, merge.texts.mine);
        if (merge.parts.length) {
          conflicts.set(key, { state, ...merge });
        }
        continue;
      }
      const text = mergeEdit(state, after.text);
      if (piece.isRecipe && piece.merged) {
        edited.set(key, getEditedCode(state, text != null));
        if (answer !== "split" || text == null) {
          newWhole.push(piece);
          keptKeys.add(key);
          continue;
        }
      } else if (piece.isRecipe && text == null) {
        newWhole.push(piece);
        continue;
      }
      // A helper changes only when something in it has another name, and the
      // person can solve that better than we do.
      mergedTexts.set(key, text ?? state.mine);
    }
    // When no edit fits, both answers give the same files.
    isAsked = !answer && [...edited.values()].some(({ fits }) => fits);
    if (isAsked) break;
    const added = newWhole.filter(({ key }) => !whole[key]);
    if (!added.length) break;
    for (const piece of added) {
      whole = addWhole(whole, piece);
    }
    next = await getNext(whole);
  }
  if (isAsked) {
    return { ok: false, edited: [...edited.values()] };
  }

  // The conflicts of each file, with the lines of the file.
  const conflictsByPath = new Map<string, Conflict>();
  for (const { state, parts } of conflicts.values()) {
    const { path } = state;
    const text = editedFiles.get(path)?.file.text ?? "";
    const start = text.slice(0, text.indexOf(state.mine ?? "")).split("\n");
    const conflict: Conflict = conflictsByPath.get(path) ?? {
      path,
      kind: "lines",
      parts: [],
    };
    conflict.parts.push(
      ...parts.map((part) => ({
        ...part,
        line: part.line + start.length - 1,
      })),
    );
    conflict.parts.sort((a, b) => a.line - b.line);
    conflictsByPath.set(path, conflict);
  }
  /** The files of each removed component that have an edit. */
  const goneFiles = new Map<string, Set<string>>();
  for (const { component, path, isGone } of left) {
    const file = editedFiles.get(path);
    const paths = goneFiles.get(component) ?? new Set();
    if (!isGone || !file || paths.has(path)) continue;
    goneFiles.set(component, paths.add(path));
    const baseText = await file.format(base.texts[path] ?? "");
    const parts = findEdits(file.file.text, baseText);
    conflictsByPath.set(path, { path, kind: "removed", parts });
  }
  const chosen = chooseSides?.([...conflictsByPath.values()]);
  if (chosen && !chosen.ok) return { ok: false, failure: chosen };
  const sides = chosen?.value ?? new Map<string, Side>();
  for (const [component, paths] of goneFiles) {
    const [mine, deleted] = (["mine", "new"] as const).map((side) =>
      [...paths].find((path) => sides.get(path) === side),
    );
    if (!mine || !deleted) continue;
    // The code needs its styles, and nothing else would use them.
    const message = `The new version has no ui/${component}, and you chose to keep ${mine} and to delete ${deleted}. Choose the same side for both files.`;
    return { ok: false, failure: { ok: false, code: "CONFIG", message } };
  }
  for (const [key, { state, texts }] of conflicts) {
    mergedTexts.set(key, texts[sides.get(state.path) ?? "mine"]);
  }

  // ---------------------------------------------------------------------------
  // The new files
  // ---------------------------------------------------------------------------

  const nextByKey = getPiecesByKey(next);
  const basePaths = getPiecesByKey(base);

  /** What the person exports from each edited file, and we did not. */
  const ownExports = new Map<string, Set<string>>();
  const readOwnExports = ({ path, base, mine }: EditedFile) => {
    if (path.endsWith(".css")) return;
    const names = getExports(mine.blocks).difference(getExports(base.blocks));
    ownExports.set(path, names);
  };
  for (const file of editedFiles.values()) {
    readOwnExports(file);
  }

  /**
   * The code that stays although the new version does not have it: what the
   * person edited and wants to keep, what their own code uses, and all that
   * this code needs.
   */
  const stayingKeys = new Set<string>();
  /** The ones that stay because the person changed them. */
  const changedKeys = new Set<string>();
  const addStaying = (key: string) => {
    const { path } = basePaths.get(key) ?? {};
    if (!path || stayingKeys.has(key) || nextByKey.has(key)) return;
    // The components in `left` have files of their own.
    if (left.some((code) => code.path === path)) return;
    stayingKeys.add(key);
    for (const use of getUses(key)) {
      addStaying(use);
    }
  };
  if (chooseSides) {
    for (const { key, path, piece, mine } of states.values()) {
      // Something can import what the person exported.
      const isOwnExport =
        mine != null &&
        !conflicts.has(key) &&
        ownExports.get(path)?.has(piece.name);
      if (nextByKey.has(key)) continue;
      if (isOwnExport || mergedTexts.get(key)) {
        addStaying(key);
        changedKeys.add(key);
      }
    }
    const addUsed = (
      path: string,
      text: string,
      /** What our new text of the same code uses, so the new version has it. */
      newWords = new Set<string>(),
    ) => {
      // The components in `left` have copies of what they use.
      if (left.some((code) => code.path === path)) return;
      for (const key of getStyles(getCode(text))) {
        addStaying(key);
      }
      if (path.endsWith(".css")) return;
      const words = getUsedNames(text).difference(newWords);
      for (const piece of base.pieces[path] ?? []) {
        if (words.has(piece.name)) {
          addStaying(piece.key);
        }
      }
      const { head = [], blocks = [] } = editedFiles.get(path)?.mine ?? {};
      const names = [
        ...getImportedNames(head).filter(({ local }) => words.has(local)),
        ...getLinkedNames({ head: [], blocks }),
      ];
      for (const name of names) {
        const from = findImportedFile(name, path);
        if (!from) continue;
        const piece = base.pieces[from]?.find(
          (piece) => piece.name === name.imported,
        );
        if (piece) {
          addStaying(piece.key);
        }
      }
    };
    for (const { path, own } of editedFiles.values()) {
      addUsed(path, own.map(({ text }) => text).join("\n"));
    }
    // The person can also call a helper of ours in our own code.
    for (const state of states.values()) {
      if (!state.isEdited) continue;
      const text = mergedTexts.get(state.key) ?? state.mine ?? "";
      const isCss = state.path.endsWith(".css");
      const after = isCss ? undefined : await getNextText(state);
      addUsed(state.path, text, getUsedNames(after?.text ?? ""));
    }
  }
  for (const key of stayingKeys) {
    const path = basePaths.get(key)?.path ?? "";
    const raw = mine.get(path);
    if (raw == null || editedFiles.has(path)) continue;
    const file = await openFile(path, raw);
    editedFiles.set(path, file);
    readState(file);
    readOwnExports(file);
  }
  const stayingNames = new Map<string, Set<string>>();
  const goneHelpers: FileChanges["goneHelpers"] = [];
  for (const key of stayingKeys) {
    const { path, piece } = basePaths.get(key) ?? {};
    if (!path || !piece || path.endsWith(".css")) continue;
    const names = stayingNames.get(path) ?? new Set();
    stayingNames.set(path, names.add(piece.name));
    // Another note has the names that a component exported.
    const isPublic = piece.isExported && key.startsWith("components/");
    if (changedKeys.has(key) && !isPublic) {
      goneHelpers.push({ name: piece.name, path });
    }
  }
  const taken = findTakenNames(stayingNames);
  if (taken) {
    return { ok: false, failure: getTakenFailure(taken) };
  }
  /** The files that get code of an edited file. */
  const openPaths = new Set(editedFiles.keys());
  for (const { key, isEdited } of states.values()) {
    const path = nextByKey.get(key)?.path;
    if (isEdited && path) {
      openPaths.add(path);
    }
  }

  /**
   * What the person has below a piece of ours that the file still has. Code of
   * ours can go away in between, and the rest keeps its order, because a
   * constant must come before the code that uses it.
   */
  const getBlocksBelow = (
    { path, own }: EditedFile,
    after: string | undefined,
    keptKeys: Set<string>,
  ) => {
    const getOwn = (key?: string): NewBlock[] =>
      own.flatMap(({ after, text }) =>
        after === key ? { text, from: path } : [],
      );
    const blocks = getOwn(after);
    const keys = (base.pieces[path] ?? []).map(({ key }) => key);
    // A piece that is new in this file has nothing below it.
    if (after && !keys.includes(after)) return blocks;
    for (const key of keys.slice(after ? keys.indexOf(after) + 1 : 0)) {
      if (keptKeys.has(key)) break;
      const text = mergedTexts.get(key) ?? states.get(key)?.mine;
      if (stayingKeys.has(key) && text) {
        blocks.push({ text, from: path, key });
      }
      blocks.push(...getOwn(key));
    }
    return blocks;
  };

  const newBlocks: NewBlocks = new Map();
  const formats = new Map<string, Format>();
  const neededNames = new Map<string, ImportedName[]>();
  const neededExports = findNeededExports();
  // The names that each file must export. At the end, the ones that it does not
  // export yet get an export.
  const exportedNames = new Map<string, Set<string>>();
  const addExportedName = (path: string, name: string) => {
    const names = exportedNames.get(path) ?? new Set();
    exportedNames.set(path, names.add(name));
  };

  for (const path of openPaths) {
    const file = editedFiles.get(path);
    const raw = mine.get(path);
    const format =
      file?.format ??
      (raw == null ? getForm(path) : await findForm(path, readText(raw).text));
    formats.set(path, format);
    const nextText = next.texts[path];
    const pieces = next.pieces[path] ?? [];
    const ids = getPieceIds(path, pieces);
    const code = splitCode(path, nextText ? await format(nextText) : "");
    const texts = new Map(code.blocks.map(({ id, text }) => [id, text]));
    const blocks: NewBlock[] = [];
    const pieceKeys = new Set(pieces.map(({ key }) => key));
    const addBlocksBelow = (key?: string) => {
      if (!file) return;
      blocks.push(...getBlocksBelow(file, key, pieceKeys));
    };
    addBlocksBelow();
    const replacedNames = file && findReplacedNames(file);
    // The pieces that the person deleted, but that other code of ours needs.
    const neededKeys = new Set<string>();
    const addNeeded = (words: Iterable<string>) => {
      const names = new Set(words);
      for (const [id, { key, name }] of ids) {
        const state = states.get(key);
        if (!state || state.mine != null || neededKeys.has(key)) continue;
        if (!names.has(name)) continue;
        // The person has something else in its place.
        if (exportsName(file?.own, name) || replacedNames?.has(name)) continue;
        neededKeys.add(key);
        addNeeded(getUsedNames(texts.get(id) ?? ""));
      }
    };
    if (!path.endsWith(".css")) {
      addNeeded(neededExports.get(path) ?? []);
      for (const [id, { key }] of ids) {
        const state = states.get(key);
        // An edited piece can have new lines of ours too.
        const text = state?.isEdited
          ? (mergedTexts.get(key) ?? state.mine)
          : texts.get(id);
        addNeeded(getUsedNames(text ?? ""));
      }
    } else {
      // A rule goes to another file because more of our files need it.
      for (const { key } of pieces) {
        const state = states.get(key);
        if (state && state.path !== path) {
          neededKeys.add(key);
        }
      }
    }
    for (const [id, piece] of ids) {
      const { key } = piece;
      const ours = texts.get(id) ?? piece.text;
      const state = states.get(key);
      // The person can take our export away.
      const isPrivate =
        state?.mine != null && hasExport(state.base) && !hasExport(state.mine);
      const text =
        mergedTexts.get(key) ?? (state?.isEdited ? state.mine : ours);
      if (!state || (text == null && neededKeys.has(key))) {
        blocks.push({ text: ours, key });
      } else if (text != null) {
        const from = state.isEdited ? state.path : undefined;
        blocks.push({ text: removeExport(text), from, key });
        // A default export of the person is in place of our export.
        if (hasExport(ours) && !isPrivate && !hasExport(removeExport(text))) {
          addExportedName(path, piece.name);
        }
      }
      addBlocksBelow(key);
    }
    newBlocks.set(path, blocks);
  }

  // The files that the code of `left` comes from, also when they do not change.
  const sources = new Map(editedFiles);
  const stays = ({ component, isGone, isUsed }: LeftCode) => {
    if (!isGone) return true;
    const [path] = goneFiles.get(component) ?? [];
    return path ? sides.get(path) !== "new" : !!isUsed;
  };
  const groups = Map.groupBy(left.filter(stays), ({ path }) => path);
  for (const [path, codes] of groups) {
    const openSource = async (path: string) => {
      const raw = mine.get(path);
      if (raw != null && !sources.has(path)) {
        sources.set(path, await openFile(path, raw));
      }
      return sources.get(path);
    };
    const file = await openSource(path);
    const keys = new Set(codes.map(({ key }) => key));
    const blocks = file ? getBlocksBelow(file, undefined, keys) : [];
    const addCopy = async (key: string) => {
      const from = basePaths.get(key)?.path;
      const source = from && (await openSource(from));
      if (!source) return;
      const ids = getPieceIds(from, base.pieces[from] ?? []);
      const id = [...ids].find(([, piece]) => piece.key === key)?.[0];
      const block = source.mine.blocks.find((block) => block.id === id);
      if (!block) return;
      const text = from === path ? block.text : removeExport(block.text);
      blocks.push({ text, from, key, isCopy: true });
    };
    for (const { key } of codes) {
      await addCopy(key);
      blocks.push(...(file ? getBlocksBelow(file, key, keys) : []));
    }
    newBlocks.set(path, blocks);
    formats.set(path, file?.format ?? getForm(path));
  }

  /**
   * Finds names of the person that go to another file with our code, and that
   * mean something else there.
   */
  const findClash = () => {
    for (const [path, blocks] of newBlocks) {
      if (path.endsWith(".css")) continue;
      const file = sources.get(path);
      const imports = [
        ...getImportedNames(splitCode(path, next.texts[path] ?? "").head),
        ...(file ? getOwnNames(file).values() : []),
      ].filter((name) => name != null);
      const moved = blocks.filter(
        ({ from, isCopy }) => from && from !== path && !isCopy,
      );
      for (const from of new Set(moved.map(({ from }) => from))) {
        const source = from && sources.get(from);
        if (!source) continue;
        const words = new Set(
          moved.flatMap((block) =>
            block.from === from ? [...getUsedNames(block.text)] : [],
          ),
        );
        const others = new Set(
          blocks.flatMap(({ key, from: origin, text }) =>
            key || origin !== from ? getDeclaredNames(path, text) : [],
          ),
        );
        const isOther = (name: string, own: ImportedName | null) =>
          others.has(name) ||
          imports.some(
            ({ local, from }) => local === name && from !== own?.from,
          );
        const names = [...getOwnNames(source)].flatMap(([name, own]) =>
          words.has(name) && isOther(name, own) ? name : [],
        );
        if (names.length) return { path, from, names };
      }
    }
    return;
  };

  /** How our files import one of them, as in the texts of `next`. */
  const getImportText = (target: string) => {
    const stems = new Set(Object.keys(next.texts).map(getStem));
    const imports = Object.entries(next.texts).flatMap(([path, text]) =>
      path.endsWith(".css")
        ? []
        : getImportedNames(splitCode(path, text).head).map(({ from }) => from),
    );
    const stem = getStem(target);
    const found = imports.find((from) => getStem(from) === stem);
    if (found) return found;
    // None of our files imports it yet, so it looks like another import.
    const other = imports.find(
      (from) => from.includes("/") && stems.has(getStem(from)),
    );
    if (!other) return `./${stem}`;
    const folder = other.slice(0, other.lastIndexOf("/"));
    const ending = /\.tsx?$/.test(other) ? posix.extname(target) : "";
    return `${folder}/${stem}${ending}`;
  };

  /** The new file of a name of ours that the code of an old file uses. */
  const findHome = (name: string, path: string) => {
    const { base: baseCode, mine, own } = sources.get(path) ?? {};
    if (own?.some(({ names }) => names.includes(name))) return;
    const imported = getImportedNames(mine?.head ?? []).find(
      ({ local }) => local === name,
    );
    const isType =
      imported?.type ||
      baseCode?.blocks.some(
        ({ names, isType }) => isType && names.includes(name),
      );
    const file = imported ? findImportedFile(imported, path) : path;
    const piece = base.pieces[file ?? ""]?.find(
      (piece) => piece.name === (imported?.imported ?? name),
    );
    if (isType || !piece) return;
    return nextByKey.get(piece.key)?.path ?? file;
  };
  const nextGraph = createImportGraph(Object.entries(next.texts), importPath);
  for (const from of editedFiles.keys()) {
    if (from.endsWith(".css")) continue;
    const params = { newBlocks, from, graph: nextGraph, findHome };
    placeOwnCode(params);
  }
  const getStatements = (path: string) => sources.get(path)?.mine.blocks;
  for (const [path, blocks] of newBlocks) {
    if (path.endsWith(".css")) continue;
    newBlocks.set(path, keepOrder({ path, blocks, getStatements }));
  }
  const clash = findClash();
  if (clash) return { ok: false, failure: getClashFailure(clash) };

  const places = new Map<string, Map<string, string>>();
  for (const [path, blocks] of newBlocks) {
    if (path.endsWith(".css")) continue;
    for (const { text, from, isCopy } of blocks) {
      if (isCopy) continue;
      for (const name of getDeclaredNames(path, text)) {
        const owner = places.get(name) ?? new Map<string, string>();
        places.set(name, owner.set(from ?? path, path));
      }
    }
  }
  /** The new file of a name that an edited file declared. */
  const findDeclaration = (name: string, from: string) => {
    const place = places.get(name)?.get(from);
    if (place) return place;
    const piece = base.pieces[from]?.find((piece) => piece.name === name);
    return piece && nextByKey.get(piece.key)?.path;
  };

  /** Follows an import to the file that has the name now. */
  const followImport = (name: ImportedName, path: string, importer = path) => {
    const file = findImportedFile(name, importer);
    if (!file) return name;
    const target = findDeclaration(name.imported, file);
    if (!target || target === path) return;
    addExportedName(target, name.imported);
    return target === file ? name : { ...name, from: getImportText(target) };
  };

  /** Follows the names that a file of the person exports from ours. */
  const followReexport = (text: string, path: string) => {
    const [block] = splitCode(path, text).blocks;
    const { names = [], comment = "" } = block?.reexport ?? {};
    let isMoved = false;
    const followed = names.flatMap((name) => {
      const file = findImportedFile(name, path);
      const target = file && findDeclaration(name.imported, file);
      if (!target) return name;
      addExportedName(target, name.imported);
      if (target === file) return name;
      isMoved = true;
      if (target === path && name.imported === name.local) return [];
      return { ...name, from: getImportText(target) };
    });
    return isMoved ? comment + printReexports(followed) : text;
  };

  for (const [path, blocks] of newBlocks) {
    if (path.endsWith(".css")) continue;
    for (const block of blocks) {
      if (block.key || block.isCopy) continue;
      block.text = followReexport(block.text, path);
    }
    // Other files can still import what the person exported here.
    const file = sources.get(path);
    const copiedNames = blocks.flatMap(({ isCopy, text }) =>
      isCopy ? getDeclaredNames(path, text) : [],
    );
    const movedNames = (file?.mine.blocks ?? []).flatMap((block) =>
      block.names.flatMap((name): ImportedName[] => {
        if (!block.exports.includes(name) || copiedNames.includes(name)) {
          return [];
        }
        if (!ownExports.get(path)?.has(name)) return [];
        const target = findDeclaration(name, path);
        if (!target) return [];
        addExportedName(target, name);
        if (target === path) return [];
        const from = getImportText(target);
        return [{ from, imported: name, local: name, type: !!block.isType }];
      }),
    );
    if (movedNames.length) {
      blocks.push({ text: printReexports(movedNames), from: path });
    }
    for (const name of neededExports.get(path) ?? []) {
      addExportedName(path, name);
    }
  }

  const declaredNames = new Map<string, Set<string>>();
  for (const [path, blocks] of newBlocks) {
    if (path.endsWith(".css")) continue;
    const declared = new Set(
      blocks.flatMap(({ text }) => getDeclaredNames(path, text)),
    );
    declaredNames.set(path, declared);
    for (const { text, from: origin } of blocks) {
      const from = origin ?? path;
      const file = sources.get(from);
      if (!file) continue;
      const own = new Set(file.mine.blocks.flatMap(({ names }) => names));
      const imported = new Map(
        getImportedNames(file.mine.head).map((name) => [name.local, name]),
      );
      for (const name of getUsedNames(text)) {
        if (declared.has(name)) continue;
        // Our text without an edit has the imports of its new file, but it can
        // use code of the person that is in another file now.
        if (!origin && !file.own.some(({ names }) => names.includes(name))) {
          continue;
        }
        const importedName = imported.get(name);
        const needed = neededNames.get(path) ?? [];
        neededNames.set(path, needed);
        if (importedName) {
          const followed = followImport(importedName, path, from);
          if (followed) {
            needed.push(followed);
          }
          continue;
        }
        const target = own.has(name) ? findDeclaration(name, from) : undefined;
        if (!target || target === path) continue;
        needed.push({
          from: getImportText(target),
          imported: name,
          local: name,
          type: file.mine.blocks.some(
            ({ names, isType }) => isType && names.includes(name),
          ),
        });
        addExportedName(target, name);
      }
    }
  }

  for (const [path, names] of exportedNames) {
    const blocks = newBlocks.get(path);
    if (!blocks) {
      // Nobody edited this file, so only the export is new.
      const before = mine.get(path) ?? null;
      const result = results.get(path) ?? { text: before };
      let text = result.text ?? next.texts[path] ?? "";
      const { blocks } = splitCode(path, readText(text).text);
      for (const block of blocks) {
        const name = block.names.find(
          (name) => names.has(name) && !exportsName(blocks, name),
        );
        if (!name) continue;
        const eol = text.includes("\r\n") ? "\r\n" : "\n";
        const [from, to] = [block.text, addNamedExport(block.text, name)].map(
          (text) => text.replaceAll("\n", eol),
        );
        text = text.replace(from ?? "", () => to ?? "");
      }
      results.set(path, { path, text, before });
      continue;
    }
    const listed = blocks.flatMap(({ text }) => splitCode(path, text).blocks);
    for (const block of blocks) {
      const name = getDeclaredNames(path, block.text).find(
        (name) => names.has(name) && !exportsName(listed, name),
      );
      if (name) {
        block.text = addNamedExport(block.text, name);
      }
    }
  }

  const editedPaths = new Set<string>();
  // With the new side, such a file goes away with the own code in it.
  for (const path of [...goneFiles.values()].flatMap((paths) => [...paths])) {
    if (sides.get(path) !== "new") continue;
    if (newBlocks.get(path)?.some(({ key }) => key)) continue;
    newBlocks.set(path, []);
  }

  /** The new file of a name for our code that was in this file. */
  const findNewHome = (name: string, path: string) => {
    const user = (base.pieces[path] ?? [])
      .flatMap(({ key, merged = [] }) => {
        const kept = nextByKey.get(key)?.piece.merged;
        return [key, ...merged.filter((other) => !kept?.includes(other))];
      })
      .flatMap((key) => nextByKey.get(key) ?? [])
      .find(
        (found) =>
          found.path !== path &&
          // A function also has its own name in its text.
          found.piece.name !== name &&
          getUsedNames(found.piece.text).has(name),
      );
    if (!user) return;
    const owner = nextByKey.values().find(({ piece }) => piece.name === name);
    return (owner ?? user).path;
  };

  const unusedNames: FileChanges["unusedNames"] = [];
  for (const [path, blocks] of newBlocks) {
    const file = sources.get(path);
    const raw = mine.get(path) ?? null;
    const nextText = next.texts[path];
    const isCss = path.endsWith(".css");
    const replacedNames = file && findReplacedNames(file);
    for (const name of replacedNames ?? []) {
      const home = findNewHome(name, path);
      if (home && home !== path) {
        unusedNames.push({ name, path, home });
      }
    }
    // Such as an import of a stylesheet of the person in one of ours.
    const ownImports =
      isCss && file ? mergeCssHead(file.base.head, file.mine.head, []) : "";
    // A file that we still have stays, also when the person deleted all of it.
    if (!ownImports && nextText == null && (!blocks.length || !file)) {
      results.set(path, { path, text: null, before: raw });
      continue;
    }
    const format = formats.get(path) ?? getForm(path);
    const ourText = nextText ? await format(nextText) : "";
    const nextHead = splitCode(path, ourText).head;
    const body = blocks.flatMap(({ text }) => text || []).join("\n\n");
    const ownHead = file ? file.mine.head : nextHead;
    const baseHead = file ? file.base.head : nextHead;
    const head = isCss
      ? mergeCssHead(baseHead, ownHead, nextHead)
      : mergeHead({
          base: baseHead,
          mine: ownHead,
          next: nextHead,
          body,
          replacedNames,
          mineBody: file?.mine.blocks.map(({ text }) => text).join("\n"),
          needed: neededNames.get(path),
          findName: (name) =>
            declaredNames.get(path)?.has(name.local)
              ? undefined
              : followImport(name, path),
          isOurs: (name) => !!findImportedFile(name, path),
        });
    const parts = [head, body].filter(Boolean);
    const code = parts.length ? `${parts.join("\n\n")}\n` : "";
    if (!isCss) {
      // The person can have both, such as a function and its namespace.
      const names = findDoubledNames(path, code).difference(
        findDoubledNames(path, readText(raw ?? "").text),
      );
      if (names.size) {
        return { ok: false, failure: getTakenFailure({ path, names }) };
      }
    }
    // A new file gets its format with the other new ones.
    const isFormatted = file?.isFormatted ?? raw != null;
    const formatted = isFormatted ? await format(code) : code;
    const text = raw == null ? formatted : writeText(formatted, readText(raw));
    results.set(path, { path, text, before: raw });
    // With the new side of a conflict, nothing of the person can be left.
    if (formatted === ourText) continue;
    const isEdited = blocks.some(({ from, isCopy }) => from && !isCopy);
    if (editedFiles.has(path) || isEdited) {
      editedPaths.add(path);
    }
  }
  for (const [path, text] of Object.entries(next.texts)) {
    if (mine.has(path) || results.has(path)) continue;
    results.set(path, { path, text, before: null });
  }

  // Nobody writes the plan before each conflict has a side, and the new side
  // can solve what this finds.
  const hasSides = conflictsByPath.keys().every((path) => sides.has(path));
  // Also without an edited file that changes, because another one can still
  // import a file that is different or gone now.
  if (hasSides) {
    const paths = [...new Set([...mine.keys(), ...results.keys()])].filter(
      (path) => !path.endsWith(".css"),
    );
    const getTexts = (getText: (path: string) => string | null | undefined) =>
      new Map(
        paths.map((path) => {
          const text = getText(path);
          return [path, text ? readText(text).text : ""] as const;
        }),
      );
    const before = getTexts((path) => mine.get(path));
    const after = getTexts((path) =>
      results.has(path) ? results.get(path)?.text : mine.get(path),
    );
    const loop = findImportLoop({
      before: createImportGraph(before, importPath),
      after: createImportGraph(after, importPath),
      ours: nextGraph,
    });
    if (loop) return { ok: false, failure: getLoopFailure(loop) };
    // With the new side, an export of the person can go away.
    const keptExports = [...ownExports].filter(
      ([path]) => sides.get(path) !== "new",
    );
    const codePaths = new Map<string, Set<string>>();
    for (const [path, blocks] of newBlocks) {
      if (path.endsWith(".css")) continue;
      const sources = blocks.flatMap(({ from }) => from ?? []);
      codePaths.set(path, new Set([path, ...sources]));
    }
    const message = findBrokenCode({
      before,
      after,
      ours: next.texts,
      codePaths,
      ownExports: new Map(keptExports),
      importPath,
    });
    if (message) {
      return { ok: false, failure: { ok: false, code: "CONFIG", message } };
    }
  }

  const all = [...edited];
  /** A conflict as the project has it after the change. */
  const getSolved = (conflict: Conflict): Conflict => {
    const side = sides.get(conflict.path);
    if (!side) return conflict;
    const before = editedFiles.get(conflict.path)?.file.text ?? "";
    const result = results.get(conflict.path);
    const after = result?.text == null ? before : readText(result.text).text;
    const parts = conflict.parts.map((part) => ({
      ...part,
      line: findLine({
        line: part.line,
        before,
        after,
        hasNewLines: side === "new",
      }),
    }));
    return { ...conflict, side, parts };
  };
  return {
    ok: true,
    value: {
      files: [...results.values()].filter(
        ({ text, before }) => text !== before,
      ),
      whole,
      kept: all.flatMap(([key, code]) => (keptKeys.has(key) ? code : [])),
      split: all.flatMap(([key, code]) => (keptKeys.has(key) ? [] : code)),
      editedPaths: [...editedPaths].sort(),
      formatPaths: [...formatPaths],
      goneHelpers,
      unusedNames,
      conflicts: Array.from(conflictsByPath.values(), getSolved),
    },
  };
}

interface TakenFailureParams {
  path: string;
  names: Iterable<string>;
}

function getTakenFailure({ path, names }: TakenFailureParams) {
  const list = new Intl.ListFormat("en").format(names);
  const message = `${path} would have ${list} twice, because our new code needs the same name there. Rename what is there now, and its uses, first.`;
  return { ok: false, code: "CONFIG", message } as const;
}

interface ClashFailureParams {
  path: string;
  from: string;
  names: string[];
}

function getClashFailure({ path, from, names }: ClashFailureParams) {
  const list = new Intl.ListFormat("en").format(names);
  const message = `${path} would have ${list} twice, because our code that uses yours from ${from} goes there. Rename yours in ${from}, and its uses, first.`;
  return { ok: false, code: "CONFIG", message } as const;
}

type ImportLoop = NonNullable<ReturnType<typeof findImportLoop>>;

function getLoopFailure({ importer, imported, names }: ImportLoop) {
  const list =
    !names.length || names.includes("*")
      ? "everything"
      : new Intl.ListFormat("en").format(new Set(names));
  const message = `${importer} would import ${list} from ${imported}, and ${imported} needs ${importer} too, so the app could not load. Move that code to a file of your own, or use it in another place, first.`;
  return { ok: false, code: "CONFIG", message } as const;
}

/** The imports of a stylesheet, with the ones that the person added. */
function mergeCssHead(base: CodeBlock[], mine: CodeBlock[], next: CodeBlock[]) {
  const has = (blocks: CodeBlock[], { text }: CodeBlock) =>
    blocks.some((block) => block.text === text);
  const kept = next.filter((block) => has(mine, block) || !has(base, block));
  const own = mine.filter((block) => !has(base, block) && !has(kept, block));
  // CSS wants each `@import` above other lines, also when the person has a
  // comment there, which makes the line their own.
  const isSource = ({ id }: CodeBlock) => id.startsWith("@source");
  return [...kept, ...own]
    .sort((a, b) => Number(isSource(a)) - Number(isSource(b)))
    .map(({ text }) => text)
    .join("\n");
}
