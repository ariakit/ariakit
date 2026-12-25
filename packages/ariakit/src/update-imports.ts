// Finds the imports of our files in the code of a project, and changes them
// when a name is in another file of ours now. It is pure and reads no file. All
// paths start at the project folder.
import { posix } from "node:path";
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

type ImportSettings = Partial<Pick<ProjectConfig, "folders" | "imports">>;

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
 * Returns the files that an import can mean. It has more than one only when an
 * alias is not clear.
 */
export type FindImported = (path: string, importText: string) => string[];

export interface CreateFindImportedParams extends ImportSettings {
  /** The files of the project that an import can mean. */
  paths: string[];
  /** The names of all dependencies of the project. */
  packages: string[];
}

/**
 * Only the import paths in `ariakit.json` say which folder they mean. This does
 * not read the settings of another alias, because TypeScript and each bundler
 * have their own. An alias stands for the first part of a path, and the other
 * parts are nearly always enough to find the file.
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
  return (path, importText) => {
    const text = removeEnding(importText);
    const isRelative = importText.startsWith(".");
    const parts = getParts(
      isRelative ? posix.join(posix.dirname(path), text) : text,
    );
    const candidates = files.get(parts.at(-1) ?? "") ?? [];
    if (isRelative) {
      return candidates
        .filter((file) => file.parts.join("/") === parts.join("/"))
        .map((file) => file.path);
    }
    const known = knownPaths.flatMap(({ start, folder }) => {
      if (!text.startsWith(`${start}/`)) return [];
      const target = posix.join(folder, text.slice(start.length));
      return candidates.filter(({ parts }) => parts.join("/") === target);
    });
    // The helpers can be below the components, and then both kinds find them.
    if (known.length) return [...new Set(known.map(({ path }) => path))];
    if (packages.includes(getPackageName(importText))) return [];
    // The alias can be a name such as `@acme/web`, which has two parts.
    const aliasLength = /^@[^/]/.test(importText) ? 2 : 1;
    const counts = candidates.map((file) => countSameEnd(parts, file.parts));
    const most = Math.max(1, parts.length - aliasLength, ...counts);
    return candidates
      .filter((_file, index) => counts[index] === most)
      .map((file) => file.path);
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
    for (const file of findImported(path, importText)) {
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

/**
 * The text that imports another file in the same way, such as with an alias.
 */
function getImportText({
  path,
  importText,
  from,
  to,
  ...settings
}: GetImportTextParams) {
  const oldEnding = importText.slice(removeEnding(importText).length);
  // Some projects write `.js` for a TypeScript file.
  const ending = /js/.test(oldEnding) ? oldEnding : posix.extname(to);
  const target = removeEnding(to) + (oldEnding && ending);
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
  const relativePath = posix.relative(posix.dirname(path), target);
  return relativePath.startsWith(".") ? relativePath : `./${relativePath}`;
}

/** What happened to a file of ours in the new version. */
export interface MovedFile {
  /** From each name that is in another file now to the path of that file. */
  names: Map<string, string>;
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
  /** The names that the person has to change, such as in `import * as ui`. */
  unsafe: MovedImport[];
}

// An `import` or `export` with names in braces, and the rest of its last line.
const namedPattern =
  /^([ \t]*)((?:import|export)(?:\s+type)?)\s*(?:([\w$]+)\s*,\s*)?\{([^{}]*)\}\s*from\s*(["'])([^"'\n]+)\5(;?)([^\n]*)/gm;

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

/** Each name that a file imports in braces, with the text of its import. */
export function getNamedImports(text: string) {
  return [...text.matchAll(namedPattern)].flatMap((match) => {
    const [, , , , inBraces = "", , importText = ""] = match;
    return getSpecifiers(inBraces).map((specifier) => ({
      name: getExportedName(specifier),
      importText,
    }));
  });
}

// The whole line, also when nothing of it stays.
const namedLinePattern = new RegExp(`${namedPattern.source}(\\n?)`, "gm");

const starPattern =
  /^([ \t]*export\s*\*\s*from\s*)(["'])([^"'\n]+)\2(;?)([^\n]*)(\n?)/gm;

const otherPattern =
  /\*\s*as\s+([\w$]+)\s+from\s*(["'])([^"'\n]+)\2|\b(?:import|require|mock|doMock)\s*\(\s*(["'])([^"'\n]+)\4/g;

// Each import, but not the lines of `starPattern`.
const anyPattern =
  /((?<!^[ \t]*export\s*\*\s*)\bfrom\s*|\bimport\s*|\b(?:import|require)\s*\(\s*)(["'])([^"'\n]+)\2/gm;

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
  const unsafe: MovedImport[] = [];

  const findMoved = (importText: string) => {
    const [from, other] = findImported(path, importText);
    if (!from || other) return;
    const file = movedFiles.get(from);
    if (!file) return;
    const getText = (to: string) =>
      getImportText({ path, importText, from, to, ...settings });
    return { ...file, from, getText };
  };

  // With the lines of the person, a file of ours can still import names that it
  // declares itself now. An import with another name for it works.
  const declared = new Set(
    [...text.matchAll(exportPattern)].flatMap(([, name]) => name ?? []),
  );
  let result = text.replace(
    namedLinePattern,
    (
      match,
      indent: string,
      keyword: string,
      defaultName: string | undefined,
      inBraces: string,
      quote: string,
      importText: string,
      semicolon: string,
      rest: string,
      end: string,
    ) => {
      const file = findMoved(importText);
      if (!file) return match;
      const specifiers = getSpecifiers(inBraces);
      const kept = specifiers.filter((specifier) => {
        const name = getExportedName(specifier);
        if (file.names.get(name) !== path) return true;
        return !declared.has(name) || /\sas\s/.test(specifier);
      });
      if (kept.length === specifiers.length) return match;
      const keptNames = kept.join(",").trimEnd() + getEndSpace(inBraces);
      const names = [defaultName, kept.length && `{${keptNames}}`];
      const newNames = names.filter(Boolean).join(", ");
      if (!newNames) return rest.trim() ? rest.trimStart() + end : "";
      const from = `from ${quote}${importText}${quote}${semicolon}`;
      return `${indent}${keyword} ${newNames} ${from}${rest}${end}`;
    },
  );

  // All names of these files are in one other file, so only the path changes.
  result = result.replace(
    anyPattern,
    (match, before: string, quote: string, importText: string) => {
      const file = findMoved(importText);
      if (!file?.to) return match;
      const newText = file.getText(file.to);
      if (newText === importText) return match;
      moved.push({ from: file.from, to: file.to, names: [] });
      return `${before}${quote}${newText}${quote}`;
    },
  );

  result = result.replace(
    namedPattern,
    (
      match,
      indent: string,
      keyword: string,
      defaultName: string | undefined,
      inBraces: string,
      quote: string,
      importText: string,
      semicolon: string,
      rest: string,
    ) => {
      const file = findMoved(importText);
      if (!file) return match;
      const kept: string[] = [];
      const groups = new Map<string, string[]>();
      const names = new Map<string, string[]>();
      for (const specifier of getSpecifiers(inBraces)) {
        const name = getExportedName(specifier);
        const to = file.names.get(name);
        if (!to) {
          kept.push(specifier);
          continue;
        }
        groups.set(to, [...(groups.get(to) ?? []), specifier.trim()]);
        names.set(to, [...(names.get(to) ?? []), name]);
      }
      if (!groups.size) return match;
      const imports = [...names].map(([to, names]): MovedImport => ({
        from: file.from,
        to,
        names,
      }));
      const write = (names: string, text: string) =>
        `${indent}${keyword} ${names} from ${quote}${text}${quote}${semicolon}`;
      const [target = "", ...otherTargets] = groups.keys();
      if (!kept.length && !defaultName && !otherTargets.length) {
        const newText = file.getText(target);
        // Such as when only the ending of the file is different.
        if (newText === importText) return match;
        moved.push(...imports);
        // The names stay on their lines, with their comments.
        return write(`{${inBraces}}`, newText) + rest;
      }
      // Nobody knows which of the names a comment is about.
      if (/\/[/*]/.test(inBraces)) {
        unsafe.push(...imports);
        return match;
      }
      moved.push(...imports);
      const start = /^\s*/.exec(inBraces)?.[0] ?? "";
      const comma = inBraces.trimEnd().endsWith(",") ? "," : "";
      const end = comma + getEndSpace(inBraces);
      const keptNames = [
        defaultName,
        kept.length && `{${start}${kept.join(",").trim()}${end}}`,
      ].filter(Boolean);
      const lines = [...groups].map(([to, names]) =>
        write(`{ ${names.join(", ")} }`, file.getText(to)),
      );
      if (keptNames.length) {
        lines.unshift(write(keptNames.join(", "), importText));
      }
      const lineBreak = rest.endsWith("\r") ? "\r\n" : "\n";
      const [first = "", ...others] = lines;
      return (
        [first + rest.trimEnd(), ...others].join(lineBreak) + getEndSpace(rest)
      );
    },
  );

  // A file has its own names already.
  const exported = new Set([path]);
  for (const [, , , importText = ""] of result.matchAll(starPattern)) {
    for (const file of findImported(path, importText)) {
      exported.add(file);
    }
  }
  result = result.replace(
    starPattern,
    (
      match,
      before: string,
      quote: string,
      importText: string,
      semicolon: string,
      rest: string,
      end: string,
    ) => {
      const file = findMoved(importText);
      if (!file) return match;
      const isReplaced = !file.exportAll.includes(file.from);
      const lineBreak = rest.endsWith("\r") ? "\r\n" : "\n";
      const write = (text: string) => `${before}${quote}${text}${quote}`;
      const lines = isReplaced ? [] : [write(importText) + semicolon];
      for (const to of file.exportAll) {
        const isExported = exported.has(to);
        if (isExported && !isReplaced) continue;
        const newText = file.getText(to);
        if (!isExported) {
          lines.push(write(newText) + semicolon);
          exported.add(to);
        }
        if (newText === importText) continue;
        const names = [...file.names.keys()].filter(
          (name) => !file.to && file.names.get(name) === to,
        );
        moved.push({ from: file.from, to, names });
      }
      if (!lines.length && !rest.trim()) return "";
      const [first = "", ...others] = lines;
      return (
        [first + rest.trimEnd(), ...others].join(lineBreak) +
        getEndSpace(rest) +
        end
      );
    },
  );

  for (const match of result.matchAll(otherPattern)) {
    const [, namespace, , text, , dynamicText] = match;
    const file = findMoved(text ?? dynamicText ?? "");
    if (!file) continue;
    for (const [name, to] of file.names) {
      const usage = namespace ? `${namespace}.${name}` : name;
      const words = result.split(/[^\w$.]+/);
      if (!words.some((word) => word === usage || word.endsWith(`.${usage}`))) {
        continue;
      }
      unsafe.push({ from: file.from, to, names: [name] });
    }
  }
  return { text: result, moved, unsafe };
}
