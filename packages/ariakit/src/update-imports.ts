// Finds the imports of our files in the code of a project, and changes them
// when a name is in another file of ours now. It is pure and reads no file. All
// paths start at the project folder.
import { posix } from "node:path";
import { hideText } from "./hide-text.ts";
import type { CodeText } from "./hide-text.ts";
import type { ImportMapping } from "./import-mappings.ts";
import { getPackageName, removeEnding } from "./place-files.ts";
import { importKinds } from "./protocol.ts";
import type { ProjectConfig } from "./protocol.ts";

function getParts(path: string) {
  return path.split("/").filter(Boolean);
}

/** How many parts are the same at the end of both paths. */
function countSameEnd(a: string[], b: string[]) {
  let count = 0;
  while (count < Math.min(a.length, b.length)) {
    if (a.at(-1 - count) !== b.at(-1 - count)) break;
    count++;
  }
  return count;
}

interface ImportSettings extends Partial<
  Pick<ProjectConfig, "folders" | "imports">
> {
  /** What the project says about its imports. */
  mappings?: ImportMapping[];
}

/** The import paths in `ariakit.json`, each with the folder that it means. */
function getKnownPaths({ folders, imports }: ImportSettings) {
  return importKinds.flatMap((kind) => {
    // A person can write the path with a slash at the end.
    const start = getParts(imports?.[kind] ?? "").join("/");
    const folder = folders?.[kind];
    return start && folder ? { start, folder } : [];
  });
}

/**
 * The places that the project gives an import, or undefined when no mapping has
 * it. As in TypeScript, an exact name wins, and then the longest start.
 */
function getPlaces(mappings: ImportMapping[] = [], importText: string) {
  let places: ImportMapping["targets"] | undefined;
  let longest = -1;
  for (const { name, targets } of mappings) {
    const [start = "", end] = name.split("*");
    const isPattern = end != null;
    const length = isPattern ? start.length : Infinity;
    const restLength = importText.length - start.length - (end?.length ?? 0);
    if (length < longest) continue;
    if (restLength < 0 || (restLength && !isPattern)) continue;
    if (!importText.startsWith(start)) continue;
    if (end && !importText.endsWith(end)) continue;
    const rest = importText.slice(start.length, start.length + restLength);
    // `package.json` and `tsconfig.json` can have the same name.
    const others = length === longest ? places : [];
    places = [
      ...(others ?? []),
      ...targets.map((target) => target?.replaceAll("*", () => rest) ?? null),
    ];
    longest = length;
  }
  return places;
}

export interface FoundImport {
  /** The files that the import can mean. */
  paths: string[];
  /**
   * Whether it means the only file of `paths`. False when nothing but the name
   * of the file is the same: `#design/button` can be any button.
   */
  isSure: boolean;
}

export type FindImported = (path: string, importText: string) => FoundImport;

export interface CreateFindImportedParams extends ImportSettings {
  /** The files of the project that an import can mean. */
  paths: string[];
  /** The names of all dependencies of the project. */
  packages: string[];
}

/**
 * The settings of the project and the import paths in `ariakit.json` say which
 * file an import means. This does not read the settings of a bundler. An alias
 * from there stands for the first part of a path, and the other parts are
 * nearly always enough to find the file.
 */
export function createFindImported({
  paths,
  packages,
  ...settings
}: CreateFindImportedParams): FindImported {
  const knownPaths = getKnownPaths(settings);
  const files = new Map<string, { path: string; parts: string[] }[]>();
  for (const path of paths) {
    const parts = getParts(removeEnding(path));
    // An import can leave out the name of an index file.
    const names = parts.at(-1) === "index" ? [parts, parts.slice(0, -1)] : [];
    for (const name of names.length ? names : [parts]) {
      const key = name.at(-1) ?? "";
      files.set(key, [...(files.get(key) ?? []), { path, parts: name }]);
    }
  }
  const getCandidates = (parts: string[]) =>
    files.get(parts.at(-1) ?? "") ?? [];
  /** The result for the places that an import means. */
  const find = (places: string[]): FoundImport => {
    const found = places.flatMap((place) => {
      const parts = getParts(removeEnding(place));
      return getCandidates(parts)
        .filter((file) => file.parts.join("/") === parts.join("/"))
        .map((file) => file.path);
    });
    // The helpers can be below the components, and then both kinds find them.
    const paths = [...new Set(found)];
    return { paths, isSure: paths.length === 1 };
  };
  return (path, importText) => {
    if (importText.startsWith(".")) {
      return find([posix.join(posix.dirname(path), importText)]);
    }
    const places = getPlaces(settings.mappings, importText);
    const ownPlaces = places?.filter((place) => place != null) ?? [];
    const mapped = find(ownPlaces);
    // Nobody knows if a place outside of the project has a file too.
    const hasAllPlaces = ownPlaces.length === places?.length;
    if (mapped.isSure && hasAllPlaces) return mapped;
    const known = find(
      knownPaths.flatMap(({ start, folder }) =>
        importText.startsWith(`${start}/`)
          ? [posix.join(folder, importText.slice(start.length))]
          : [],
      ),
    );
    if (known.paths.length) return known;
    if (mapped.paths.length) return { ...mapped, isSure: false };
    // The settings say that it is not in the project.
    if (places && !ownPlaces.length) return mapped;
    if (packages.includes(getPackageName(importText))) return mapped;
    const parts = getParts(removeEnding(importText));
    const candidates = getCandidates(parts);
    // The alias can be a name such as `@acme/web`, which has two parts.
    const aliasLength = /^@[^/]/.test(importText) ? 2 : 1;
    const counts = candidates.map((file) => countSameEnd(parts, file.parts));
    const most = Math.max(1, parts.length - aliasLength, ...counts);
    const guessed = candidates
      .filter((_file, index) => counts[index] === most)
      .map((file) => file.path);
    return {
      paths: guessed,
      isSure: guessed.length === 1 && most > 1 && !places,
    };
  };
}

// `from("name")` is a call, such as `Array.from("name")`.
const textPattern =
  /(\b(?:from|(?:import|require)(?:\s*\()?)\s*)?(["'`])([^"'`\n]+)\2|url\(([^"'()\n]+)\)/g;

/**
 * The files that a code file or a stylesheet can need, with the text of the
 * import. It looks at each string, because `vi.mock("./button")` needs the file
 * too.
 */
export function getImportedFiles(
  path: string,
  text: string,
  findImported: FindImported,
) {
  const imported = new Map<string, string>();
  for (const match of text.matchAll(textPattern)) {
    const [, before, , string, address] = match;
    // Vite has options after the path, such as `./button.tsx?raw`.
    const [importText] = (string ?? address ?? "").split("?");
    if (!importText) continue;
    // Another string can be a word that is the name of a file, such as "list".
    if (!before && /^[\w-]+$/.test(importText)) continue;
    for (const file of findImported(path, importText).paths) {
      imported.set(file, importText);
    }
  }
  return imported;
}

interface GetImportTextParams extends ImportSettings {
  /** The file with the import. */
  path: string;
  /** The text of today, which means the file `from`. */
  importText: string;
  from: string;
  to: string;
}

/** Undefined when nothing says how the alias imports the other file. */
function getAliasText(
  { importText, from, ...settings }: GetImportTextParams,
  target: string,
) {
  const knownPaths = getKnownPaths(settings);
  const isKnown = knownPaths.some(({ start }) =>
    importText.startsWith(`${start}/`),
  );
  if (isKnown) {
    // The folder of the helpers can be in the one of the components.
    const known = knownPaths
      .map(({ start, folder }) => ({
        start,
        rest: posix.relative(folder, target),
      }))
      .filter(({ rest }) => rest && !/^\.\.(?:\/|$)/.test(rest))
      .sort((a, b) => a.rest.length - b.rest.length)[0];
    if (known) return `${known.start}/${known.rest}`;
  } else if (!importText.startsWith(".")) {
    // Vite finds such a path in the root of the project.
    const start = importText.startsWith("/") ? "/" : "";
    const parts = getParts(removeEnding(importText));
    const fromParts = getParts(removeEnding(from));
    const count = countSameEnd(parts, fromParts);
    const alias = parts.slice(0, parts.length - count);
    // The folder that the alias stands for.
    const folder = fromParts.slice(0, fromParts.length - count);
    const targetParts = getParts(target);
    if (folder.every((part, index) => part === targetParts[index])) {
      return start + [...alias, ...targetParts.slice(folder.length)].join("/");
    }
  }
  return;
}

/**
 * The text that imports another file in the same way, such as with an alias.
 */
function getImportText(params: GetImportTextParams) {
  const { path, importText, from, to, mappings } = params;
  const oldEnding = importText.slice(removeEnding(importText).length);
  // Some projects write `.js` for a TypeScript file.
  const ending = /js/.test(oldEnding) ? oldEnding : posix.extname(to);
  const target = removeEnding(to) + (oldEnding && ending);
  const means = (text: string, file: string) =>
    getPlaces(mappings, text)?.some((place) => {
      if (place == null) return false;
      if (removeEnding(place) !== removeEnding(file)) return false;
      const ending = posix.extname(place);
      // The mapping can have an ending, such as `./src/ui/*.tsx`.
      return !/^\.[cm]?tsx?$/.test(ending) || ending === posix.extname(file);
    });
  const text = getAliasText(params, target);
  // An exact mapping of the old file says nothing about another one.
  if (text && (means(text, to) || !means(importText, from))) return text;
  const relativePath = posix.relative(posix.dirname(path), target);
  return relativePath.startsWith(".") ? relativePath : `./${relativePath}`;
}

/** What happened to a file of ours in the new version. */
export interface MovedFile {
  /** From each name that is in another file now to the path of that file. */
  names: Map<string, string>;
  /** The names that the file of the project had before this update. */
  oldNames?: Set<string>;
  /** The file with all of the names, when the old file goes away. */
  to?: string;
  /**
   * The files that `export * from` this file means now. It can still have this
   * file.
   */
  exportAll: string[];
}

export interface MovedImport {
  from: string;
  to: string;
  /** Empty when the import has all names of the file. */
  names: string[];
}

export interface UnsafeImport extends MovedImport {
  importText: string;
}

export interface MoveImportsParams extends ImportSettings {
  path: string;
  text: string;
  findImported: FindImported;
  /** From the path of our file. */
  movedFiles: Map<string, MovedFile>;
}

export interface MoveImportsResult {
  text: string;
  /** The names whose imports are different in the text. */
  moved: MovedImport[];
  /**
   * The names that the person has to check, such as in `import * as ui` or in
   * an import that is maybe not ours.
   */
  unsafe: UnsafeImport[];
}

/** The name that a file exports, for `button as b` or `type ButtonProps`. */
function getExportedName(specifier: string) {
  return /^\s*(?:type\s+(?!as\b))?([\w$]+)/.exec(specifier)?.[1] ?? "";
}

/** The parts between the commas, without comments, which can have a comma. */
function getSpecifiers(inBraces: string) {
  return inBraces
    .replace(/\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\n]*/g, "")
    .split(",")
    .filter((specifier) => specifier.trim());
}

const exportPattern =
  /^[ \t]*export\s+(?:default\s+)?(?:declare\s+)?(?:async\s+)?(?:abstract\s+)?(?:function(?:\s*\*)?|class|const|let|var|interface|type|enum)\s+([\w$]+)|^[ \t]*export\s+(?:type\s+)?\{([^{}]*)\}/gm;

/** The names that a file of the project exports now. */
export function getExportedNames(text: string) {
  const names = [...text.matchAll(exportPattern)].flatMap(
    ([, name, inBraces = ""]) =>
      name ??
      getSpecifiers(inBraces).map(
        (specifier) => specifier.trim().split(/\s+/).at(-1) ?? "",
      ),
  );
  return new Set(names);
}

/** The spaces and line breaks at the end of a text. */
function getEndSpace(text: string) {
  return text.slice(text.trimEnd().length);
}

/** An `import` or `export` with a path. */
interface Declaration {
  start: number;
  /** After the semicolon. */
  end: number;
  /** Such as `import` or `export type`. */
  keyword: string;
  defaultName?: string;
  /** The text between the braces. */
  inBraces?: string;
  /** The name after `* as`. */
  namespace?: string;
  /** What an `export *` exports. */
  star?: "all" | "types";
  importText: string;
  /** Where `importText` starts. */
  textStart: number;
}

// These are for a text of `hideText`, so a string has only spaces.
const declarationPattern =
  /^(import|export)\b(?:([\w$\s,*{}]*?)\bfrom)?\s*(["'])( *)\3;?/;
const namesPattern =
  /^(\s+type(?=[\s{]))?\s*(?:([\w$]+)\s*,\s*)?\{([^{}]*)\}\s*$/;
const callPattern = /\b(?:import|require)\s*\(\s*(["'])( *)\1/g;

/** All imports and exports with a path, but not the calls of `import()`. */
function getDeclarations(text: string, { code, starts }: CodeText) {
  return starts.flatMap((start, index): Declaration[] => {
    const match = declarationPattern.exec(code.slice(start, starts[index + 1]));
    if (!match) return [];
    const [all, keyword = "", clause = "", , string = ""] = match;
    const end = start + all.length;
    const textStart = start + all.lastIndexOf(string + match[3]);
    const names = namesPattern.exec(clause);
    const [star, starType] = /^(\s+type)?\s*\*\s*$/.exec(clause) ?? [];
    const [, type = "", defaultName, inBraces] = names ?? [];
    const bracesStart = start + keyword.length + clause.indexOf("{") + 1;
    return [
      {
        start,
        end,
        keyword: type ? `${keyword} type` : keyword,
        defaultName,
        // The code has no comments.
        inBraces:
          inBraces == null
            ? undefined
            : text.slice(bracesStart, bracesStart + inBraces.length),
        namespace: /\*\s*as\s+([\w$]+)/.exec(clause)?.[1],
        star: star == null ? undefined : starType ? "types" : "all",
        importText: text.slice(textStart, textStart + string.length),
        textStart,
      },
    ];
  });
}

/** Each name that a file imports in braces, with the text of its import. */
export function getNamedImports(text: string) {
  return getDeclarations(text, hideText(text)).flatMap(
    ({ inBraces = "", importText }) =>
      getSpecifiers(inBraces).map((specifier) => ({
        name: getExportedName(specifier),
        importText,
      })),
  );
}

// Each text that looks like an import, also in a string, a template, or a mock.
const anyPattern =
  /(\b(?:export\s+(?:type\s+)?\*\s*)?\b(?:from|import)\s*|\b(?:import|require|mock|doMock)\s*\(\s*)(["'])([^"'\n]+)\2/g;

/** Leaves out the path of each import for which the function returns true. */
export function hideImports(
  text: string,
  isHidden: (importText: string) => boolean,
) {
  return text.replace(
    anyPattern,
    (match, before: string, quote: string, importText: string) =>
      isHidden(importText) ? before + quote + quote : match,
  );
}

interface Edit {
  start: number;
  end: number;
  text: string;
}

function applyEdits(text: string, edits: Edit[]) {
  let result = "";
  let index = 0;
  // Two edits at one place keep their order.
  for (const edit of [...edits].sort((a, b) => a.start - b.start)) {
    result += text.slice(index, edit.start) + edit.text;
    index = edit.end;
  }
  return result + text.slice(index);
}

/**
 * Changes the imports of names that are in another file of ours now. It changes
 * nothing else in the text, and it leaves out an import that is not clear.
 */
export function moveImports({
  path,
  text,
  findImported,
  movedFiles,
  ...settings
}: MoveImportsParams): MoveImportsResult {
  const moved: MovedImport[] = [];
  const unsafe: UnsafeImport[] = [];
  const edits: Edit[] = [];
  const hidden = hideText(text);
  const { code, comments } = hidden;
  const declarations = getDeclarations(text, hidden);

  const findMoved = (importText: string) => {
    const { paths, isSure } = findImported(path, importText);
    return paths.flatMap((from) => {
      const file = movedFiles.get(from);
      if (!file) return [];
      const getText = (to: string) =>
        getImportText({ path, importText, from, to, ...settings });
      return { ...file, from, isSure, getText };
    });
  };
  type FoundFile = ReturnType<typeof findMoved>[number];

  const addUnsafe = (imports: MovedImport[], importText: string) => {
    unsafe.push(...imports.map((moved) => ({ ...moved, importText })));
  };

  /** Replaces a declaration. The first line goes in its place. */
  const editLines = ({ start, end }: Declaration, lines: string[]) => {
    const lineStart = text.lastIndexOf("\n", start - 1) + 1;
    // The line break in a comment is no code, so the whole comment is here.
    const lineBreakIndex = code.indexOf("\n", end);
    const lineEnd = lineBreakIndex === -1 ? text.length : lineBreakIndex;
    const before = text.slice(lineStart, start);
    const rest = text.slice(end, lineEnd);
    const [first, ...others] = lines;
    if (first == null) {
      const space = rest.length - rest.trimStart().length;
      const isAlone = !before.trim() && !rest.trim();
      const edit = isAlone
        ? { start: lineStart, end: lineEnd + 1 }
        : { start, end: end + space };
      edits.push({ ...edit, text: "" });
      return;
    }
    edits.push({ start, end, text: first });
    const indent = /^[ \t]*/.exec(before)?.[0] ?? "";
    const lineBreak = rest.endsWith("\r") ? "\r\n" : "\n";
    // A comment stays next to the first line, but not other code.
    const hasCode = !!code.slice(end, lineEnd).trim();
    const place = hasCode ? end : end + rest.trimEnd().length;
    for (const line of others) {
      edits.push({ start: place, end: place, text: lineBreak + indent + line });
    }
  };

  // With the lines of the person, a file of ours can still import names that it
  // declares itself now. An import with another name for it works.
  const declared = new Set(
    [...text.matchAll(exportPattern)].flatMap(([, name]) => name ?? []),
  );
  const isDeclared = ({ names }: FoundFile, specifier: string) => {
    const name = getExportedName(specifier);
    if (names.get(name) !== path) return false;
    return declared.has(name) && !/\sas\s/.test(specifier);
  };

  const moveNames = (declaration: Declaration, file: FoundFile) => {
    const { from, isSure } = file;
    const { start, end, keyword, defaultName, importText, textStart } =
      declaration;
    let { inBraces = "" } = declaration;
    const kept: string[] = [];
    const groups = new Map<string, string[]>();
    const imports: MovedImport[] = [];
    const specifiers = getSpecifiers(inBraces);
    const others = specifiers.filter((name) => !isDeclared(file, name));
    for (const specifier of isSure ? others : specifiers) {
      const name = getExportedName(specifier);
      const to = file.names.get(name);
      if (!to) {
        kept.push(specifier);
        continue;
      }
      const group = groups.get(to) ?? [];
      group.push(specifier.trim());
      if (group.length === 1) {
        groups.set(to, group);
        imports.push({ from, to, names: [] });
      }
      imports.find((moved) => moved.to === to)?.names.push(name);
    }
    if (!isSure) return addUnsafe(imports, importText);

    const quote = text.charAt(textStart - 1);
    const semicolon = text.charAt(end - 1) === ";" ? ";" : "";
    const write = (names: string[], text: string) =>
      `${keyword} ${names.join(", ")} from ${quote}${text}${quote}${semicolon}`;
    const defaultNames = defaultName ? [defaultName] : [];

    const isShorter = others.length < specifiers.length;
    if (isShorter) {
      const names = others.join(",").trimEnd();
      inBraces = names && names + getEndSpace(inBraces);
      if (!names && !defaultName) {
        editLines(declaration, []);
        return;
      }
    }
    /** Changes the path. The names stay on their lines, with their comments. */
    const changePath = (newText: string) => {
      if (isShorter) {
        const names = [...defaultNames, ...(inBraces ? [`{${inBraces}}`] : [])];
        editLines(declaration, [write(names, newText)]);
      } else if (newText !== importText) {
        const pathEnd = textStart + importText.length;
        edits.push({ start: textStart, end: pathEnd, text: newText });
      }
      return newText !== importText;
    };

    if (file.to) {
      // All names of the file are in the other one.
      if (changePath(file.getText(file.to))) {
        moved.push({ from, to: file.to, names: [] });
      }
      return;
    }
    const [target, ...otherTargets] = groups.keys();
    if (!target) {
      changePath(importText);
      return;
    }
    if (!kept.length && !defaultName && !otherTargets.length) {
      // The text is the same when only the ending of the file is different.
      if (changePath(file.getText(target))) {
        moved.push(...imports);
      }
      return;
    }
    // Nobody knows which of the names a comment is about.
    if (comments.some(([place]) => start < place && place < end)) {
      return addUnsafe(imports, importText);
    }
    moved.push(...imports);
    const startSpace = /^\s*/.exec(inBraces)?.[0] ?? "";
    const comma = inBraces.trimEnd().endsWith(",") ? "," : "";
    const endSpace = comma + getEndSpace(inBraces);
    const keptNames = kept.join(",").trim();
    const names = [
      ...defaultNames,
      ...(keptNames ? [`{${startSpace}${keptNames}${endSpace}}`] : []),
    ];
    const lines = [...groups].map(([to, names]) =>
      write([`{ ${names.join(", ")} }`], file.getText(to)),
    );
    if (names.length) {
      lines.unshift(write(names, importText));
    }
    editLines(declaration, lines);
  };

  // The files that an `export *` has already. A file has its own names too. An
  // import that is not clear does not count, because then the names could get
  // lost. A second `export *` of the same file changes nothing.
  const exported = { all: new Set([path]), types: new Set<string>() };
  for (const { star, importText } of declarations) {
    if (!star) continue;
    const { paths, isSure } = findImported(path, importText);
    if (!isSure) continue;
    for (const file of paths) {
      exported[star].add(file);
    }
  }
  /** An `export type *` does not export the values that an `export *` needs. */
  const isExported = (file: string, star: Declaration["star"]) =>
    exported.all.has(file) || (star === "types" && exported.types.has(file));
  /** The names of an `export *` that are in other files now. */
  const getStarMoves = (
    file: FoundFile,
    { star, importText }: Pick<Declaration, "star" | "importText">,
  ) => {
    const { from, names, exportAll, getText } = file;
    return exportAll.flatMap((to): MovedImport[] => {
      if (to === from) return [];
      if (isExported(to, star) && exportAll.includes(from)) return [];
      if (getText(to) === importText) return [];
      const movedNames = [...names.keys()].filter(
        (name) => !file.to && names.get(name) === to,
      );
      return [{ from, to, names: movedNames }];
    });
  };
  const moveStar = (declaration: Declaration, file: FoundFile) => {
    const { from, isSure, exportAll, getText } = file;
    const { start, end, star = "all", importText, textStart } = declaration;
    const moves = getStarMoves(file, declaration);
    if (!isSure) return addUnsafe(moves, importText);
    moved.push(...moves);
    const write = (newText: string) =>
      text.slice(start, textStart) +
      newText +
      text.slice(textStart + importText.length, end);
    const lines = exportAll.includes(from) ? [write(importText)] : [];
    for (const to of exportAll) {
      if (isExported(to, star)) continue;
      exported[star].add(to);
      lines.push(write(getText(to)));
    }
    editLines(declaration, lines);
  };

  const movePath = (importText: string, textStart: number) => {
    const [file] = findMoved(importText);
    if (!file?.isSure || !file.to) return false;
    const { from, to } = file;
    const newText = file.getText(to);
    if (newText === importText) return true;
    const pathEnd = textStart + importText.length;
    edits.push({ start: textStart, end: pathEnd, text: newText });
    moved.push({ from, to, names: [] });
    return true;
  };

  /** Where the paths start that need no other look. */
  const done = new Set<number>();
  for (const declaration of declarations) {
    const { inBraces, namespace, star, importText, textStart } = declaration;
    if (inBraces != null || star) {
      const move = star ? moveStar : moveNames;
      for (const file of findMoved(importText)) {
        move(declaration, file);
      }
    } else if (!movePath(importText, textStart) && namespace) {
      continue;
    }
    done.add(textStart);
  }
  for (const match of code.matchAll(callPattern)) {
    const [call, , string = ""] = match;
    const textStart = match.index + call.length - 1 - string.length;
    const importText = text.slice(textStart, textStart + string.length);
    if (movePath(importText, textStart)) {
      done.add(textStart);
    }
  }

  // What stays can be an import that is not clear, a mock, or an example.
  const words = text.split(/[^\w$.]+/);
  for (const match of text.matchAll(anyPattern)) {
    const [all, before = "", , importText = ""] = match;
    const textStart = match.index + all.length - 1 - importText.length;
    if (done.has(textStart)) continue;
    const isComment = comments.some(
      ([start, end]) => start < textStart && textStart < end,
    );
    if (isComment) continue;
    const declaration = declarations.find(
      (declaration) => declaration.textStart === textStart,
    );
    for (const file of findMoved(importText)) {
      // This one has no names that the file can use.
      if (before.startsWith("export")) {
        const star = /^export\s+type\b/.test(before) ? "types" : "all";
        addUnsafe(getStarMoves(file, { star, importText }), importText);
        continue;
      }
      for (const [name, to] of file.names) {
        // Without a declaration, a word of the code only looks like the name.
        const isOld = file.oldNames?.has(name) ?? true;
        if (!declaration && !isOld) continue;
        const usage = declaration ? `${declaration.namespace}.${name}` : name;
        const isUsed = words.some(
          (word) => word === usage || word.endsWith(`.${usage}`),
        );
        if (!isUsed) continue;
        addUnsafe([{ from: file.from, to, names: [name] }], importText);
      }
    }
  }
  return { text: applyEdits(text, edits), moved, unsafe };
}
