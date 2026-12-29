// Looks at the finished files before anybody writes them. A change that would
// break the code of a person stops, also for a reason that no other rule knows.
import { findLinks, leadsTo } from "./import-graph.ts";
import { getImportedNames } from "./merge-imports.ts";
import {
  getImportPaths,
  getUsedNames,
  hasJsx,
  splitCode,
  trySplitCode,
} from "./split-code.ts";
import type { CodeBlock, SplitCode } from "./split-code.ts";

/** The names that other files can import, with `*` for all of a module. */
export function getExports(blocks: Pick<CodeBlock, "exports">[]) {
  return new Set(blocks.flatMap(({ exports }) => exports));
}

/**
 * Whether other files can have a name of a file. With `export *`, nobody can
 * tell, but this never exports the default of the other file.
 */
function canImport(exported: Set<string>, name: string) {
  return exported.has(name) || (exported.has("*") && name !== "default");
}

/** The names that a file has twice, also when it only exports them twice. */
export function findDoubledNames(path: string, text: string) {
  const { head, blocks } = splitCode(path, text);
  const isDoubled = (name: string, index: number, names: string[]) =>
    name !== "*" && names.indexOf(name) !== index;
  const declared = [
    ...getImportedNames(head).map(({ local }) => local),
    // A type can have the name of a value.
    ...blocks.flatMap(({ names, isType }) => (isType ? [] : names)),
  ];
  const [others = [], declarations = []] = [false, true].map((isDeclaration) =>
    blocks.filter(({ names }) => names.length > 0 === isDeclaration),
  );
  const exported = [
    ...getExports(declarations),
    ...others.flatMap(({ exports }) => exports),
  ];
  return new Set([
    ...declared.filter(isDoubled),
    ...exported.filter(isDoubled),
  ]);
}

/** The names that all code of a file can use. */
function getKnownNames({ head, blocks }: SplitCode) {
  return new Set([
    ...getImportedNames(head).map(({ local }) => local),
    ...blocks.flatMap(({ names }) => names),
  ]);
}

/** The names that a file uses without a declaration or an import. */
function findFreeNames(code: SplitCode) {
  const text = code.blocks.map(({ text }) => text).join("\n");
  return getUsedNames(text).difference(getKnownNames(code));
}

export interface FindBrokenCodeParams {
  /**
   * Our files in the project before and after the change, without stylesheets.
   * A file that goes away has an empty text.
   */
  before: Map<string, string>;
  after: Map<string, string>;
  /** Our new files, as a project without an edit has them. */
  ours: Record<string, string>;
  /**
   * The files that can have code of the person, with the files of before that
   * their code comes from.
   */
  codePaths: Map<string, Set<string>>;
  /** What the person exports from their files, and we do not. */
  ownExports: Map<string, Set<string>>;
  /** How the files of the project import ours, such as `@/components/ui`. */
  importPath?: string;
}

/**
 * Finds a file that goes away, but that another one still imports. This is also
 * for an import without a name to look for, such as `import * as ui`.
 */
function findGoneImport({
  before,
  after,
  importPath,
}: Pick<FindBrokenCodeParams, "before" | "after" | "importPath">) {
  const gone = [...before].flatMap(([path, text]) =>
    text && !after.get(path) ? path : [],
  );
  if (!gone.length) return;
  /** Whether an import finds a new file with the name of the old one. */
  const isReplaced = (from: string, path: string) => {
    const [ending] = /\.tsx?$/.exec(from) ?? [];
    const plainPath = path.replace(/\.tsx?$/, "");
    const endings = ending ? [ending] : [".ts", ".tsx"];
    return endings.some((ending) => after.get(plainPath + ending));
  };
  for (const [importer, text] of after) {
    // With a syntax error, nobody can tell.
    if (!trySplitCode(importer, text)) continue;
    const imports = getImportPaths(text);
    const path = gone.find((path) =>
      imports.some(
        (from) =>
          leadsTo({ from, importer, path, importPath }) &&
          !isReplaced(from, path),
      ),
    );
    if (path) return { importer, path };
  }
  return;
}

/**
 * Says what a change would break. What does not work before the change is not
 * our business.
 */
export function findBrokenCode({
  before,
  after,
  ours,
  codePaths,
  ownExports,
  importPath,
}: FindBrokenCodeParams) {
  const readCode = (texts: Map<string, string>, path: string) =>
    trySplitCode(path, texts.get(path) ?? "");

  for (const [path, names] of ownExports) {
    const code = readCode(after, path);
    if (!code) continue;
    const exported = getExports(code.blocks);
    const name = [...names].find((name) => !canImport(exported, name));
    if (!name) continue;
    const text = name === "default" ? "default export" : `export ${name}`;
    return `${path} would lose its ${text}, which you added. Put that export into a file of your own first.`;
  }

  // The names that the code has from other files, but that they do not export.
  const findMissing = (texts: Map<string, string>) =>
    [...findLinks(texts, importPath)].flatMap(([path, targets]) =>
      [...targets].flatMap(([from, links]) => {
        const code = readCode(texts, from);
        const exported = getExports(code?.blocks ?? []);
        // With a syntax error, nobody can tell.
        if (!code) return [];
        return links.flatMap(({ imported: name }) => {
          const hasNoName = !name || name === "*";
          if (hasNoName || canImport(exported, name)) return [];
          return { path, name, from };
        });
      }),
    );
  const oldMissing = findMissing(before);
  const missing = findMissing(after).find(
    ({ path, name }) =>
      !oldMissing.some((old) => old.path === path && old.name === name),
  );
  if (missing) {
    const { path, name, from } = missing;
    return `${path} would import ${name} from ${from}, which would not export it. Move your code in these files to a file of your own first.`;
  }

  const goneImport = findGoneImport({ before, after, importPath });
  if (goneImport) {
    const { importer, path } = goneImport;
    return `${importer} would import ${path}, which would not be there any more. Move your code in these files to a file of your own first.`;
  }

  for (const [path, sources] of codePaths) {
    const code = readCode(after, path);
    if (!code) continue;
    const findJsx = ({ blocks }: SplitCode) =>
      blocks.find(({ text }) => hasJsx(text));
    const jsx = path.endsWith(".ts") && findJsx(code);
    if (jsx && !findJsx(readCode(before, path) ?? code)) {
      const [name = "your code"] = jsx.names;
      return `${path} would have the JSX of ${name}, which works only in a file with the ending .tsx. Move this JSX to a component of your own first.`;
    }
    const codes = [ours[path], ...[...sources].map((path) => before.get(path))]
      .map((text) => trySplitCode(path, text ?? ""))
      .filter((code) => code != null);
    // One of the texts that the code comes from must have the name, and none
    // can use it without that, such as `window`. A variable inside of a
    // function can be in a conflict, which the person sees.
    const known = new Set(codes.flatMap((code) => [...getKnownNames(code)]));
    const free = new Set(codes.flatMap((code) => [...findFreeNames(code)]));
    const [name] = findFreeNames(code).intersection(known).difference(free);
    if (!name) continue;
    return `${path} would use ${name}, which it would not have any more. Move your code in this file to a file of your own first.`;
  }
  return;
}
