// Finds which of our files import each other. When they do so in a circle, one
// of them can run before what it needs is there, and the app does not load.
import { posix } from "node:path";
import { getLinkedNames } from "./merge-imports.ts";
import { trySplitCode } from "./split-code.ts";
import type { ImportedName } from "./split-code.ts";

/** From a file to the files that it imports, with the names. */
export type ImportGraph = Map<string, Map<string, string[]>>;

interface LeadsToParams {
  /** The text of the import. */
  from: string;
  /** The file with the import. */
  importer: string;
  path: string;
  /** How the files of the project import the folder of our components. */
  importPath?: string;
}

/** The name of a file in an import, without its folder and its ending. */
export function getStem(text: string) {
  return text.replace(/^.*\//, "").replace(/\.tsx?$/, "");
}

/**
 * Whether an import leads to this file of ours. A person can have a file or a
 * package with the same name.
 */
export function leadsTo({ from, importer, path, importPath }: LeadsToParams) {
  const target = path.replace(/\.tsx?$/, "");
  const text = from.replace(/\.[jt]sx?$/, "");
  if (text.startsWith(".")) {
    return (
      posix.join(posix.dirname(importer), text) === posix.normalize(target)
    );
  }
  if (importPath && text === `${importPath}/${getStem(path)}`) return true;
  // An alias such as `@/`. With a name in it, it can be a package.
  const [, rest] = /^[@~#$]\/(.+\/.+)$/.exec(text) ?? [];
  return !!rest && `/${target}`.endsWith(`/${rest}`);
}

/** Files with their paths. */
export type Texts = Iterable<readonly [path: string, text: string]>;

/**
 * Finds the names that each of these files has from another one of them. The
 * name of an import such as `import "./button.tsx"` is empty.
 */
export function findLinks(texts: Texts, importPath?: string) {
  const codes = [...texts]
    .filter(([path]) => /\.tsx?$/.test(path))
    // A file that goes away has no text, and there can be a new one with the
    // same name and another ending.
    .sort(([, a], [, b]) => Number(!a) - Number(!b));
  const links = new Map<string, Map<string, ImportedName[]>>();
  for (const [importer, text] of codes) {
    const targets = new Map<string, ImportedName[]>();
    links.set(importer, targets);
    // Nothing changes in a file with an error, so it is not for this command.
    const code = trySplitCode(importer, text);
    const statements = (code?.head ?? []).flatMap(
      (block) => block.import ?? [],
    );
    // An import without a name runs the file too.
    const nameless = statements
      .filter(({ names }) => !names.length)
      .map(({ from, type }) => ({ from, imported: "", local: "", type }));
    const names = Map.groupBy(
      [...(code ? getLinkedNames(code) : []), ...nameless],
      ({ from }) => from,
    );
    for (const [from, group] of names) {
      const path = codes.find(
        ([path]) =>
          path !== importer && leadsTo({ from, importer, path, importPath }),
      )?.[0];
      if (!path) continue;
      targets.set(path, [...(targets.get(path) ?? []), ...group]);
    }
  }
  return links;
}

/** Reads the imports between these files, without the ones of types. */
export function createImportGraph(texts: Texts, importPath?: string) {
  const graph: ImportGraph = new Map();
  for (const [importer, targets] of findLinks(texts, importPath)) {
    const imports = new Map<string, string[]>();
    graph.set(importer, imports);
    for (const [path, names] of targets) {
      const values = names.filter(({ type }) => !type);
      if (!values.length) continue;
      imports.set(
        path,
        values.flatMap(({ imported }) => imported || []),
      );
    }
  }
  return graph;
}

/** The files from one to another one that it imports, also through others. */
function findRoute(graph: ImportGraph, path: string, target: string) {
  // From each file to the one that imports it.
  const importers = new Map<string, string | null>([[path, null]]);
  // The loop also visits what it adds.
  for (const [importer] of importers) {
    if (importer === target) break;
    for (const imported of graph.get(importer)?.keys() ?? []) {
      if (importers.has(imported)) continue;
      importers.set(imported, importer);
    }
  }
  if (!importers.has(target)) return;
  const route: string[] = [];
  for (
    let current: string | null | undefined = target;
    current;
    current = importers.get(current)
  ) {
    route.unshift(current);
  }
  return route;
}

/** Whether a file imports another one, also through others. */
export function isImporting(graph: ImportGraph, path: string, target: string) {
  return !!findRoute(graph, path, target);
}

export interface FindImportLoopParams {
  /** The project before and after a change. */
  before: ImportGraph;
  after: ImportGraph;
  /** Our files without an edit. They never import each other in a circle. */
  ours: ImportGraph;
}

/**
 * Finds an import that closes a circle, and that is there because of the code
 * of the person. A circle that the project already has is not our business.
 */
export function findImportLoop({ before, after, ours }: FindImportLoopParams) {
  for (const [path, imports] of after) {
    for (const target of imports.keys()) {
      if (before.get(path)?.has(target)) continue;
      const route = findRoute(after, target, path);
      if (!route) continue;
      const files = [path, ...route];
      for (const [index, importer] of files.entries()) {
        const imported = files[index + 1];
        if (!imported || ours.get(importer)?.has(imported)) continue;
        const names = after.get(importer)?.get(imported) ?? [];
        return { importer, imported, names };
      }
    }
  }
  return;
}
