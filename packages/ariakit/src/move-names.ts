// Finds our code that has another file in a new version, and changes the
// imports of it in the code of the person.
import type { ComposedPiece } from "./compose/compose.ts";
import type { Unit } from "./compose/model.ts";
import type { FileFormat } from "./format-files.ts";
import { readImportMappings } from "./import-mappings.ts";
import type { ComposedProject } from "./place-composed.ts";
import { removeEnding } from "./place-files.ts";
import type { Plan } from "./protocol.ts";
import { readCode } from "./read-code.ts";
import type { ImportConfig } from "./source.ts";
import {
  createFindImported,
  getImportedFiles,
  moveImports,
} from "./update-imports.ts";
import type { MovedFile, MovedImport } from "./update-imports.ts";

/** From the key of a piece in one version to its key in the next one. */
export type MovedKeys = Map<string, string>;

/**
 * Finds the code that moved to another file of our source. Its key has the name
 * of the file, so an edit of it would look like an edit of code that is gone.
 *
 * Only exports have a name that tells what they are. Two helpers with the same
 * name can have nothing to do with each other, so a helper must also have the
 * same code, or follow the exports of its own file.
 */
export function findMovedKeys(before: Unit[], after: Unit[]): MovedKeys {
  const beforeKeys = new Set(before.map(({ key }) => key));
  const afterKeys = new Set(after.map(({ key }) => key));
  const newUnits = after.filter(({ key }) => !beforeKeys.has(key));
  const goneUnits = before.filter(({ key }) => !afterKeys.has(key));
  const moved: MovedKeys = new Map();
  /** The new files of the exports of each old one. */
  const homes = new Map<string, Set<string>>();
  for (const isExported of [true, false]) {
    for (const { key, name, kind, module, exported, code } of goneUnits) {
      if (exported !== isExported) continue;
      const home = newUnits.find(
        (unit) =>
          unit.name === name &&
          unit.kind === kind &&
          (unit.code.text === code.text ||
            (unit.exported === exported &&
              (exported || homes.get(module)?.has(unit.module)))),
      );
      if (!home) continue;
      moved.set(key, home.key);
      if (exported) {
        homes.set(module, (homes.get(module) ?? new Set()).add(home.module));
      }
    }
  }
  return moved;
}

/** The same files, with the keys of the next version. */
export function moveKeys<T extends Pick<ComposedProject, "pieces">>(
  project: T,
  moved: MovedKeys,
): T {
  const getKey = (key: string) => moved.get(key) ?? key;
  const movePiece = (piece: ComposedPiece): ComposedPiece => ({
    ...piece,
    key: getKey(piece.key),
    ...(piece.merged && { merged: piece.merged.map(getKey) }),
  });
  const pieces = Object.entries(project.pieces).map(
    ([path, list]) => [path, list.map(movePiece)] as const,
  );
  return { ...project, pieces: Object.fromEntries(pieces) };
}

/** From the path of our old file to its names, with their new files. */
export type MovedNames = Map<string, Map<string, string>>;

interface ReadAppParams {
  project: string;
  settings: ImportConfig;
  /** The names of all dependencies of the project. */
  packages: string[];
  /** The paths of our files before and after the update. */
  ourPaths: Set<string>;
}

/** Reads the code of the person, and how it imports files. */
function readApp({ project, settings, packages, ourPaths }: ReadAppParams) {
  const code = readCode(project);
  const mappings = readImportMappings(project);
  // A new file of ours can have the name of an old one with another ending, and
  // then an import still means the old one.
  const knownPaths = new Set([...code.keys()].map(removeEnding));
  const newPaths = [...ourPaths].filter(
    (path) => !knownPaths.has(removeEnding(path)),
  );
  const findImported = createFindImported({
    ...settings,
    mappings,
    paths: [...code.keys(), ...newPaths],
    packages,
  });
  return { code, mappings, findImported };
}

/** From the path of each file of ours to a file of the app that needs it. */
export function findImporters(params: ReadAppParams) {
  const { code, findImported } = readApp(params);
  const importers = new Map<string, string>();
  for (const [path, text] of code) {
    if (params.ourPaths.has(path)) continue;
    for (const file of getImportedFiles(path, text, findImported)) {
      importers.set(file, importers.get(file) ?? path);
    }
  }
  return importers;
}

interface MoveNamesParams extends ReadAppParams {
  names: MovedNames;
  /** Whether the update deletes a file of ours. */
  isDeleted: (path: string) => boolean;
  fileFormat: FileFormat;
}

/** Changes the imports in the files of the person. */
export async function moveNames({
  names,
  isDeleted,
  fileFormat,
  ...params
}: MoveNamesParams): Promise<Pick<Plan, "write" | "notes">> {
  const write: Plan["write"] = [];
  const notes: Plan["notes"] = [];
  if (!names.size) return { write, notes };
  const { settings, ourPaths } = params;
  const { code, mappings, findImported } = readApp(params);
  const movedFiles = new Map(
    Array.from(names, ([path, homes]): [string, MovedFile] => {
      const paths = new Set([path, ...homes.values()]);
      if (isDeleted(path)) {
        paths.delete(path);
      }
      return [path, { names: homes, exportAll: [...paths] }];
    }),
  );
  const addNote = (
    path: string,
    { from, to, names }: MovedImport,
    /** The import that the person must check. */
    importText?: string,
  ) => {
    const what = names.length ? `${names.join(", ")} from` : "All of";
    const verb = names.length > 1 ? "are" : "is";
    const place = `${what} ${from} ${verb} in ${to} now.`;
    const message = importText
      ? `${place} Check "${importText}" in ${path} by hand.`
      : `${place} The import in ${path} is different.`;
    notes.push({ code: "MOVED", path, message });
  };
  for (const [path, before] of code) {
    if (ourPaths.has(path)) continue;
    const { text, moved, unsafe } = moveImports({
      ...settings,
      mappings,
      path,
      text: before,
      findImported,
      movedFiles,
    });
    for (const item of moved) {
      addNote(path, item);
    }
    for (const item of unsafe) {
      addNote(path, item, item.importText);
    }
    if (text === before) continue;
    const texts = await fileFormat.format([{ path, text, before }]);
    write.push({ path, text: texts.get(path) ?? text, before });
  }
  return { write, notes };
}
