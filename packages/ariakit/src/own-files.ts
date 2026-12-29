import { existsSync } from "node:fs";
import { basename, dirname, join, posix } from "node:path";
import { readFolder, readTextFile } from "./files.ts";
import type { Plan } from "./protocol.ts";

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
