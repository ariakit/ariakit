import {
  accessSync,
  closeSync,
  constants,
  existsSync,
  lstatSync,
  openSync,
  readFileSync,
  readdirSync,
  realpathSync,
} from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

/** From the lock file to its package manager. The first one wins. */
export const lockFiles = {
  "pnpm-lock.yaml": "pnpm",
  "pnpm-workspace.yaml": "pnpm",
  "yarn.lock": "yarn",
  "bun.lock": "bun",
  "bun.lockb": "bun",
  "package-lock.json": "npm",
  "npm-shrinkwrap.json": "npm",
} as const;

// There is nothing, a part of the path is a file, or the path is a folder.
const noFileCodes = ["ENOENT", "ENOTDIR", "EISDIR"];

// There is no folder, or nobody can open it.
const noFolderCodes = ["ENOENT", "ENOTDIR", "EACCES", "EPERM"];

/** Reads a file, or returns null when it does not exist. */
export function readBytes(path: string) {
  try {
    return readFileSync(path);
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    if (!("code" in error)) throw error;
    if (!noFileCodes.includes(String(error.code))) throw error;
    return null;
  }
}

/** The same for the text of a file. */
export function readTextFile(path: string) {
  return readBytes(path)?.toString("utf8") ?? null;
}

/** What is at a path, without following it as a link. */
export function getPathInfo(path: string) {
  try {
    return lstatSync(path);
  } catch {
    return;
  }
}

/**
 * Follows the links of a path. The end of it can be missing. Returns null for a
 * link to a file or a folder that is missing.
 */
function getRealPath(path: string): string | null {
  if (existsSync(path)) return realpathSync(path);
  if (getPathInfo(path)?.isSymbolicLink()) return null;
  const parent = dirname(path);
  return parent === path ? path : getRealPath(parent);
}

/**
 * Whether a path from a folder stays in this folder, also when a part of the
 * path is a link. A link that leads nowhere counts as outside, because a write
 * would create the file there.
 */
export function isInside(folder: string, path: string) {
  const from = getRealPath(folder);
  const to = getRealPath(resolve(folder, path));
  if (from == null) return false;
  if (to == null) return false;
  const result = relative(from, to);
  if (isAbsolute(result)) return false;
  return result !== ".." && !result.startsWith(`..${sep}`);
}

/** Throws when nobody can make or remove something in a folder. */
export function checkFolderAccess(path: string) {
  // The write makes the missing folders in this one.
  const folder = getFolders(path).find((folder) => existsSync(folder)) ?? path;
  // Throws for a file in the place of the folder.
  readdirSync(folder);
  accessSync(folder, constants.W_OK);
}

/** Throws when nobody can write a file, or make it with its folders. */
export function checkFileAccess(path: string) {
  if (!existsSync(path)) return checkFolderAccess(dirname(path));
  // Throws for a folder in the place of the file, and changes nothing.
  closeSync(openSync(path, "r+"));
}

/** The folder and all folders around it, from the inside to the outside. */
export function getFolders(path: string) {
  const folders = [path];
  let folder = path;
  while (dirname(folder) !== folder) {
    folder = dirname(folder);
    folders.push(folder);
  }
  return folders;
}

/**
 * The folder and the ones around it, up to the root of the repository. Without
 * Git, a lock file of a package manager shows the root. Without both, it is the
 * folder alone, because a folder around it can be the home folder of a person.
 * When the folder is a link, these are the ones around its target, as for a
 * package manager.
 */
export function getRepositoryFolders(path: string) {
  const folders = getFolders(existsSync(path) ? realpathSync(path) : path);
  const findRoot = (files: string[]) =>
    folders.findIndex((folder) =>
      files.some((file) => existsSync(join(folder, file))),
    );
  const gitRoot = findRoot([".git"]);
  const root = gitRoot === -1 ? findRoot(Object.keys(lockFiles)) : gitRoot;
  return folders.slice(0, Math.max(root, 0) + 1);
}

/**
 * What is in a folder. Without the folder, that is nothing. A folder that
 * nobody can open is empty too, such as the data of a database of another user.
 */
export function readFolder(path: string) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    if (!("code" in error)) throw error;
    if (!noFolderCodes.includes(String(error.code))) throw error;
    return [];
  }
}

/** The folders of packages (`vendor` for PHP), and what a build writes. */
const ignoredFolders = [
  "node_modules",
  "vendor",
  "dist",
  "build",
  "out",
  "coverage",
];

/** The folders in a folder that can have code of the project. */
export function getSourceFolders(path: string) {
  return readFolder(path)
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => !name.startsWith(".") && !ignoredFolders.includes(name))
    .sort();
}
