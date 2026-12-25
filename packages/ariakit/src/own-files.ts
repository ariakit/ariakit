import { existsSync } from "node:fs";
import { basename, dirname, join, posix } from "node:path";
import { readFolder, readTextFile } from "./files.ts";
import { placePath } from "./place-files.ts";
import type { FileId, Manifest, Plan, ProjectConfig } from "./protocol.ts";

/**
 * The texts of our files that the project still has, as `placeFiles` takes them
 * in `existing`. A file that is not at its place is not in the result.
 */
export function readOwnFiles(
  project: string,
  { files, folders }: Pick<ProjectConfig, "files" | "folders">,
  manifest: Pick<Manifest, "items">,
) {
  const result: Record<FileId, string> = {};
  for (const id of files) {
    const path = placePath({ id, manifest, folders });
    const text = readTextFile(join(project, path));
    if (text == null) continue;
    result[id] = text;
  }
  return result;
}

/**
 * The files that an import of our file could mean too: `button.js` and the
 * folder `button` for our `button.tsx`. Our file would hide them.
 */
function findHiddenFiles(project: string, path: string) {
  const getImportName = (name: string) =>
    name.toLowerCase().replace(/\.[cm]?[jt]sx?$/, "");
  const folder = dirname(path);
  const name = basename(path);
  return readFolder(join(project, folder))
    .map((entry) => entry.name)
    .filter((other) => other !== name)
    .filter((other) => getImportName(other) === getImportName(name))
    .map((other) => posix.join(folder, other));
}

/**
 * The paths of the files that somebody else has where our new files go, for the
 * error `EXISTS`. A file with the same text is not in the way.
 */
export function findFilesInWay(
  project: string,
  files: Pick<Plan["write"][number], "path" | "text">[],
) {
  return files.flatMap(({ path, text }) => {
    const target = join(project, path);
    if (!existsSync(target)) return findHiddenFiles(project, path);
    return readTextFile(target) === text ? [] : [path];
  });
}
