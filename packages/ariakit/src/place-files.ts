// Writes the paths and the imports of our files. The command line, the MCP
// server, the site, and the tests all call it, so nobody writes an import in
// another way. It is pure and reads no file.
import type {
  FileId,
  Folders,
  ImportPaths,
  Kind,
  Manifest,
  Name,
} from "./protocol.ts";
import { importKinds } from "./protocol.ts";

/** Two files that cannot be in one project, or a file that nobody can place. */
export class PlaceError extends Error {
  override name = "PlaceError";
}

export interface PlacePathParams {
  id: FileId;
  manifest: Pick<Manifest, "items">;
  folders: Folders;
  /**
   * The example that the file is for. Without it, the first example that has
   * the file in `own`. Some examples share a file, and each one gets a copy.
   */
  example?: Name;
}

export interface PlaceFilesParams {
  /**
   * The one of an answer is enough. It needs an entry for each file of
   * `existing` that the version has, or the imports of that file are not seen.
   */
  manifest: Manifest;
  files: Record<FileId, string>;
  folders: Folders;
  /** Without it, all imports are relative. */
  imports?: ImportPaths;
  /**
   * `keep` when `allowImportingTsExtensions` is on. Follow `extends` and
   * `references` in `tsconfig.json`.
   */
  endings: "keep" | "remove";
  /** Whether our files that need it start with `"use client"`. */
  useClient: boolean;
  /**
   * The names of all dependencies in the `package.json` of the project, of each
   * type, but not its own name. They tell a component of a package from an
   * alias of the project: `@acme/ui/button` can be both.
   */
  packages: string[];
  /**
   * The examples that get a file. Without a name here, a file under `examples/`
   * in `files` is an error.
   */
  examples?: Name[];
  /**
   * All of our files as the project has them now, also those that the manifest
   * does not have any more. Imports get the same text as there, such as
   * `@/lib/keys`.
   */
  existing?: Record<FileId, string>;
}

export interface PlaceIndexCssParams {
  manifest: Pick<Manifest, "items" | "styleOrder">;
  /** All of our files in the project. */
  files: FileId[];
  folders: Folders;
  /** The text that the project has now. */
  existing?: string;
  removed?: FileId[];
}

/** The names come from a person, and `constructor` is a valid one. */
function getOwn<T>(record: Record<string, T>, key: string) {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

function getKind(id: FileId) {
  // The type of an id says that it starts with a kind.
  return id.slice(0, id.indexOf("/")) as Kind;
}

function getParts(path: string) {
  return path.split("/").filter((part) => part && part !== ".");
}

function joinPath(...paths: string[]) {
  const parts = paths.flatMap(getParts);
  const path = parts.join("/");
  // On Windows, `..\ui` and `C:/ui` leave the project too.
  if (parts.includes("..") || /\\|^[a-z]:/i.test(path)) {
    throw new PlaceError(`The path leaves the project: ${paths.join("/")}`);
  }
  return path;
}

function countSameParts(a: string[], b: string[]) {
  const index = a.findIndex((part, i) => part !== b[i]);
  return index === -1 ? a.length : index;
}

/** The import text between two paths, such as `./button.tsx`. */
function getRelativePath(from: string, to: string) {
  const fromParts = getParts(from).slice(0, -1);
  const toParts = getParts(to);
  const same = countSameParts(fromParts, toParts.slice(0, -1));
  const up = fromParts.slice(same).map(() => "..");
  const path = [...up, ...toParts.slice(same)].join("/");
  return up.length ? path : `./${path}`;
}

/** Resolves the import text of a file to a path from the project folder. */
function resolvePath(from: string, text: string) {
  const parts = getParts(from).slice(0, -1);
  for (const part of getParts(text)) {
    if (part === "..") {
      parts.pop();
    } else {
      parts.push(part);
    }
  }
  return parts.join("/");
}

/**
 * The path of a file from the project folder.
 *
 * An example becomes `<examples>/dialog-side-sheet-example.tsx`. One with more
 * files of its own gets a folder, such as
 * `<examples>/navigation-top-bar-example/index.tsx`, next to its `router.tsx`.
 *
 * `index.css` is in no version. Its path is always `<styles>/index.css`.
 */
export function placePath({
  id,
  manifest,
  folders,
  example = findExample(id, manifest),
}: PlacePathParams) {
  const kind = getKind(id);
  const rest = id.slice(kind.length + 1);
  if (kind !== "examples") return joinPath(folders[kind], rest);
  const item = example ? getOwn(manifest.items, example) : undefined;
  if (!example || !item?.own.includes(id)) {
    throw new PlaceError(`No example has the file ${id}`);
  }
  const name = `${example.replaceAll("/", "-")}-example`;
  if (item.own.length === 1) {
    return joinPath(folders.examples, `${name}.tsx`);
  }
  const folder = joinPath(folders.examples, name);
  if (id === item.entry) return joinPath(folder, "index.tsx");
  if (id === `examples/${example}.server.ts`) {
    return joinPath(folder, "index.server.ts");
  }
  // The file is in the folder of the example, or in the one of its recipe.
  const parts = getParts(rest);
  const same = countSameParts(parts.slice(0, -1), getParts(example));
  return joinPath(folder, ...parts.slice(same));
}

function findExample(id: FileId, manifest: Pick<Manifest, "items">) {
  if (getKind(id) !== "examples") return;
  for (const [name, item] of Object.entries(manifest.items)) {
    if (item.type === "example" && item.own.includes(id)) return name;
  }
  return;
}

// `import … from "…"`, `export … from "…"`, `import "…"`, and `import("…")`.
// The search for `from` ends at the next `import` or `export`. Without this, a
// long file without quotes and semicolons takes seconds.
const importPattern =
  /(^[ \t]*(?:import|export)\b(?:(?!\n[ \t]*(?:import|export)\b)[^;'"`])*?\bfrom\s*|^[ \t]*import\s*|\bimport\(\s*)(["'])([^"'\n]+)\2/gm;

/** The names in the braces of `import { button as b, type Button } from`. */
function getImportedNames(clause: string) {
  const [, inBraces = ""] = clause.split(/[{}]/);
  return inBraces.split(",").map((name) => {
    const [first = "", second] = name.trim().split(/\s+/);
    return first === "type" && second ? second : first;
  });
}

/** Each import text of a file, with the names that it imports. */
function getImports(text: string) {
  const imports = new Map<string, string[]>();
  for (const [, clause = "", , importText] of text.matchAll(importPattern)) {
    if (!importText) continue;
    const names = imports.get(importText) ?? [];
    imports.set(importText, [...names, ...getImportedNames(clause)]);
  }
  return imports;
}

function replaceImports(
  text: string,
  getText: (importText: string) => string | undefined,
) {
  return text.replace(
    importPattern,
    (_match, before: string, quote: string, importText: string) =>
      `${before}${quote}${getText(importText) ?? importText}${quote}`,
  );
}

/** The ids of a record, whose keys are strings for TypeScript. */
export function getIds(record: Record<FileId, unknown>) {
  return Object.keys(record) as FileId[];
}

function getEnding(path: string) {
  return /\.[cm]?[jt]sx?$/.exec(path)?.[0] ?? "";
}

export function removeEnding(path: string) {
  return path.slice(0, path.length - getEnding(path).length);
}

/** True for an ending that `allowImportingTsExtensions` is about. */
function isTsEnding(ending: string) {
  return ending === ".ts" || ending === ".tsx";
}

/** The last part of a path without its ending, such as `button`. */
function getStem(path: string) {
  return removeEnding(path.slice(path.lastIndexOf("/") + 1));
}

/** The package of an import text, such as `@acme/ui` for `@acme/ui/button`. */
export function getPackageName(text: string) {
  const parts = text.split("/");
  return parts.slice(0, text.startsWith("@") ? 2 : 1).join("/");
}

/** The import text that a file uses for each of our files. */
type KnownImports = Map<FileId, string>;

interface LearnImportsParams {
  /** The text of the file in the project. */
  existing: string;
  /** Our files that it can import, with the names that each one exports. */
  targets: Map<FileId, string[]>;
  isPackage: (text: string) => boolean;
  getDefaultText: (id: FileId) => string;
}

/**
 * Finds how a file of the project writes the imports of our files. No two files
 * of one version have the same last part of the path, so the last part and an
 * imported name are enough. The names tell our `link.tsx` from `next/link`. So
 * this needs no `tsconfig.json` for an alias.
 */
function learnImports({
  existing,
  targets,
  isPackage,
  getDefaultText,
}: LearnImportsParams) {
  const known: KnownImports = new Map();
  const imports = getImports(existing);
  for (const id of targets.keys()) {
    const defaultText = getDefaultText(id);
    for (const text of imports.keys()) {
      const ending = getEnding(text);
      if (ending && !isTsEnding(ending)) continue;
      // The project can have other endings now than at the last time. But we
      // write no ending after an import path, so there it is an edit.
      const isSame = defaultText.startsWith(".")
        ? removeEnding(text) === removeEnding(defaultText)
        : text === defaultText;
      if (!isSame) continue;
      imports.delete(text);
      known.set(id, defaultText);
    }
  }
  // A file can import our button and the one of a package. Then ours counts.
  const entries = [...imports].sort(
    ([a], [b]) => Number(isPackage(a)) - Number(isPackage(b)),
  );
  for (const [text, names] of entries) {
    const id = [...targets.keys()].find(
      (id) => !known.has(id) && getStem(id) === getStem(text),
    );
    if (!id) continue;
    if (!targets.get(id)?.some((name) => names.includes(name))) continue;
    known.set(id, text);
  }
  return known;
}

interface Alias {
  before: string;
  /** The ending of the import text. Any TypeScript ending counts as `.ts`. */
  ending: string;
}

function getAlias(text: string): Alias {
  const ending = getEnding(text);
  return {
    before: text.slice(0, text.lastIndexOf("/") + 1),
    ending: isTsEnding(ending) ? ".ts" : ending,
  };
}

/**
 * The alias that most of these imports use for one kind, such as `@/lib/`.
 * Undefined when at least as many are relative.
 */
function findAlias(maps: Iterable<KnownImports>, kind: Kind) {
  const aliases = new Map<string, Alias & { count: number }>();
  let relative = 0;
  for (const map of maps) {
    for (const [id, text] of map) {
      if (getKind(id) !== kind) continue;
      if (text.startsWith(".")) {
        relative++;
        continue;
      }
      const { before, ending } = getAlias(text);
      const key = `${before} ${ending}`;
      const alias = aliases.get(key) ?? { before, ending, count: 0 };
      alias.count++;
      aliases.set(key, alias);
    }
  }
  const [top] = [...aliases.values()].sort((a, b) => b.count - a.count);
  if (!top) return;
  if (top.count <= relative) return;
  return top;
}

/**
 * Returns the text for each path from the project folder.
 *
 * @throws {PlaceError} When two files get the same path or the same import,
 *   when a file has no place, or when an import is not in the text.
 */
export function placeFiles({
  manifest,
  files,
  folders,
  imports = {},
  endings,
  useClient,
  packages,
  examples = [],
  existing = {},
}: PlaceFilesParams) {
  const result: Record<string, string> = {};
  const importedAs = new Map<string, FileId>();
  const ids = getIds(files).sort();

  const getImportStart = (kind: Kind) => {
    const importKind = importKinds.find((importKind) => importKind === kind);
    return importKind && imports[importKind];
  };

  const getImportText = (from: string, id: FileId, example?: Name) => {
    const kind = getKind(id);
    const start = getImportStart(kind);
    if (start) {
      const parts = [...getParts(start), id.slice(kind.length + 1)];
      // The `exports` of a package can add the ending, and no bundler needs it.
      return removeEnding(parts.join("/"));
    }
    // An example can only import its own copy of an example file.
    const params = { id, manifest, folders };
    const to = placePath(kind === "examples" ? { ...params, example } : params);
    const path = getRelativePath(from, to);
    return endings === "keep" ? path : removeEnding(path);
  };

  const existingIds = getIds(existing).filter(
    (id) => getKind(id) !== "examples",
  );
  // True when the project has the file in the folder of another kind. Then its
  // import has the old path, which is not the choice of the person.
  const isMoved = (target: FileId) =>
    existingIds.some(
      (id) =>
        getKind(id) !== getKind(target) && getStem(id) === getStem(target),
    );

  const isPackage = (text: string) => packages.includes(getPackageName(text));

  const knownImports = new Map<FileId, KnownImports>();
  // Without the imports of packages. A person can replace our button in one
  // file with the one of a package. That file keeps it, or an update has a
  // conflict there, but it is no alias for other files.
  const aliasImports = new Map<FileId, KnownImports>();
  for (const id of existingIds) {
    const info = manifest.files[id];
    const text = existing[id];
    if (!info || text == null) continue;
    const path = placePath({ id, manifest, folders });
    const targets = new Map(
      Object.values(info.imports)
        .filter((target) => !isMoved(target))
        .map((target) => [target, manifest.files[target]?.exports ?? []]),
    );
    const known = learnImports({
      existing: text,
      targets,
      isPackage,
      getDefaultText: (target) => getImportText(path, target),
    });
    knownImports.set(id, known);
    const aliases = [...known].filter(([, text]) => !isPackage(text));
    aliasImports.set(id, new Map(aliases));
  }

  // The ending of an alias can come from another file, and button.styles.ts has
  // another one than button.tsx.
  const getAliasText = ({ before, ending }: Alias, id: FileId) => {
    const text = `${before}${getStem(id)}`;
    if (!isTsEnding(ending)) return `${text}${ending}`;
    return endings === "keep" ? `${text}${getEnding(id)}` : text;
  };

  const place = (id: FileId, example?: Name) => {
    const info = manifest.files[id];
    const text = files[id];
    if (!info) throw new PlaceError(`The manifest does not have ${id}`);
    if (text == null) throw new PlaceError(`The text of ${id} is missing`);
    const path = placePath({ id, manifest, folders, example });
    // Some file systems ignore the case.
    const importPath = endings === "keep" ? path : removeEnding(path);
    const key = importPath.toLowerCase();
    const other = importedAs.get(key);
    if (other) {
      throw new PlaceError(`${other} and ${id} have the same path: ${key}`);
    }
    importedAs.set(key, id);

    const known = knownImports.get(id);
    const own = aliasImports.get(id);
    const missing = new Set(Object.keys(info.imports));
    const getText = (importText: string) => {
      const target = getOwn(info.imports, importText);
      // An import of a package, or a line of the code that an example shows.
      if (!target) return;
      missing.delete(importText);
      const knownText = known?.get(target);
      // Only the package knows its files, so this text keeps its ending.
      if (knownText && isPackage(knownText)) return knownText;
      if (knownText) return getAliasText(getAlias(knownText), target);
      const kind = getKind(target);
      const hasKind = own && [...own.keys()].some((id) => getKind(id) === kind);
      // An import path in `ariakit.json` says more than the other files, which
      // can still have an earlier one.
      const others = getImportStart(kind) ? [] : aliasImports.values();
      const alias = findAlias(hasKind ? [own] : others, kind);
      if (alias) return getAliasText(alias, target);
      return getImportText(path, target, example);
    };
    let code = replaceImports(text, getText);
    if (missing.size) {
      const texts = [...missing].join(", ");
      throw new PlaceError(`${id} does not import ${texts}`);
    }
    if (useClient && info.client) {
      code = `"use client";\n\n${code}`;
    }
    result[path] = code;
  };

  for (const id of ids) {
    if (getKind(id) === "examples") continue;
    place(id);
  }
  const placedExamples = new Set<FileId>();
  for (const example of new Set(examples)) {
    const item = getOwn(manifest.items, example);
    if (item?.type !== "example") {
      throw new PlaceError(`${example} is not an example`);
    }
    for (const id of item.own) {
      place(id, example);
      placedExamples.add(id);
    }
  }
  for (const id of ids) {
    if (getKind(id) !== "examples") continue;
    if (placedExamples.has(id)) continue;
    throw new PlaceError(`No example was asked for that has the file ${id}`);
  }
  return result;
}

const cssStatementPattern = /^\s*@(?:import|source)\b/;
const cssImportPattern = /^\s*@import\s+(?:url\(\s*)?["']?([^"')\s;]+)/;
const cssSourcePattern = /^\s*@source\s+["']([^"']+)["']/;
// What can come before an import: `@charset "utf-8";` and `@layer a, b;`.
const cssHeadPattern = /^(?:\s*@(?:charset|layer)\b[^{;]*;)+/;

/** A statement of `index.css`, from its first line to its last one. */
interface CssStatement {
  path: string;
  start: number;
  end: number;
}

// A comment, or something that can have `/*` or a quote in it: an escape such
// as `.it\'s`, a string such as `@source "../emails/*.tsx"`, and an address. As
// in CSS, a string without its last quote ends with the line. Each part ends in
// one search, also in a very long line.
const cssCommentPattern =
  /\/\*[\s\S]*?(?:\*\/|$)|\\[^\n]|"(?:\\(?:\r\n|[\s\S])|[^"\\\n])*"?|'(?:\\(?:\r\n|[\s\S])|[^'\\\n])*'?|url\((?:\\[^\n]|[^\\()"'\n])*\)/g;

/** The text without its comments, and with the same length. */
export function hideCssComments(css: string) {
  return css.replace(cssCommentPattern, (match) =>
    match.startsWith("/*") ? " ".repeat(match.length) : match,
  );
}

/**
 * The text without its comments, strings, and addresses, and with the same
 * length. Each of them can have a `;`, such as the address of a font. A string
 * can follow a word without a space, so it gets no letters.
 */
export function hideCssTexts(css: string) {
  return css.replace(cssCommentPattern, (match) =>
    (match.startsWith("/*") ? " " : ".").repeat(match.length),
  );
}

interface CssLine {
  text: string;
  /** The text without its comments, which can have code in them. */
  code: string;
}

/**
 * Splits a text into lines, but not inside a comment, so that nobody can put a
 * new line into one.
 */
function getCssLines(text: string) {
  const code = hideCssComments(text);
  let start = 0;
  return code.split("\n").map((line): CssLine => {
    const lineStart = start;
    const end = start + line.length;
    start = end + 1;
    return { text: text.slice(lineStart, end), code: line };
  });
}

/**
 * Makes `<styles>/index.css`, with one import for each CSS file, in
 * `styleOrder`, and an `@source` line for each of our folders. In an existing
 * text, it adds the missing lines in the right place, takes out the imports of
 * `removed`, and keeps all other lines.
 *
 * It reads the text by lines, so it does not see a second statement on a line.
 */
export function placeIndexCss({
  manifest,
  files,
  folders,
  existing = "",
  removed = [],
}: PlaceIndexCssParams) {
  const indexPath = joinPath(folders.styles, "index.css");
  const eol = existing.includes("\r\n") ? "\r\n" : "\n";
  // Some editors save a mark for the byte order, which has to stay the first
  // character of the file.
  const mark = existing.startsWith("\uFEFF") ? "\uFEFF" : "";
  const css = existing.slice(mark.length).replaceAll("\r\n", "\n");
  const lines = css ? getCssLines(css) : [];
  const getPath = (id: FileId) => placePath({ id, manifest, folders });

  const insert = (index: number, newLines: string[]) => {
    lines.splice(
      index,
      0,
      ...newLines.map((line) => ({ text: line, code: line })),
    );
  };

  const findStatements = (pattern: RegExp) =>
    lines.flatMap(({ code }, start): CssStatement[] => {
      // Looking for the end from each line would take long in a large file.
      if (!cssStatementPattern.test(code)) return [];
      const length = lines
        .slice(start)
        .findIndex((line) => line.code.includes(";"));
      const end = start + Math.max(0, length);
      const codes = lines.slice(start, end + 1).map((line) => line.code);
      const text = pattern.exec(codes.join("\n"))?.[1];
      if (!text) return [];
      return [{ path: resolvePath(indexPath, text), start, end }];
    });

  // The line after the imports, and after what has to come before them.
  const findImportsEnd = () => {
    const ends = findStatements(cssImportPattern).map(({ end }) => end);
    const code = lines.map((line) => line.code).join("\n");
    const head = cssHeadPattern.exec(code)?.[0];
    if (head) {
      ends.push(head.split("\n").length - 1);
    }
    return Math.max(-1, ...ends) + 1;
  };

  const removedPaths = new Set(removed.map(getPath));
  // From the last one, so that the lines of the others stay the same.
  for (const statement of findStatements(cssImportPattern).reverse()) {
    if (!removedPaths.has(statement.path)) continue;
    lines.splice(statement.start, statement.end - statement.start + 1);
  }

  const styles = new Set(files.filter((id) => getKind(id) === "styles"));
  for (const id of styles) {
    if (manifest.styleOrder.includes(id)) continue;
    throw new PlaceError(`${id} is not in the order of the styles`);
  }
  for (const [order, id] of manifest.styleOrder.entries()) {
    if (!styles.has(id)) continue;
    const path = getPath(id);
    const imports = findStatements(cssImportPattern);
    if (imports.some((statement) => statement.path === path)) continue;
    const findImports = (ids: FileId[]) => {
      const paths = new Set(ids.map(getPath));
      return imports.filter((statement) => paths.has(statement.path));
    };
    const before = findImports(manifest.styleOrder.slice(0, order));
    const after = findImports(manifest.styleOrder.slice(order + 1));
    // After all files that it needs. Without one of them, before the files that
    // need it, or after the imports of the person.
    const index = before.length
      ? Math.max(...before.map(({ end }) => end)) + 1
      : after.length
        ? Math.min(...after.map(({ start }) => start))
        : findImportsEnd();
    insert(index, [`@import "${getRelativePath(indexPath, path)}";`]);
  }

  const missingSources = new Set(
    Object.values(folders).map((path) => joinPath(path)),
  );
  const sources = findStatements(cssSourcePattern);
  for (const { path } of sources) {
    missingSources.delete(path);
  }
  const sourceLines = [...missingSources].map(
    (path) => `@source "${getRelativePath(indexPath, path)}";`,
  );
  if (sourceLines.length && sources.length) {
    const index = Math.max(...sources.map(({ end }) => end)) + 1;
    insert(index, sourceLines);
  } else if (sourceLines.length) {
    insert(findImportsEnd(), ["", ...sourceLines]);
  }
  if (lines.at(-1)?.text !== "") {
    insert(lines.length, [""]);
  }
  const text = lines.map((line) => line.text).join("\n");
  return mark + text.replaceAll("\n", eol);
}
