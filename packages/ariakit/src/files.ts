import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";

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

/** Reads a file, or returns null when it does not exist. */
export function readTextFile(path: string) {
  try {
    return readFileSync(path, "utf8");
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    if (!("code" in error)) throw error;
    if (!noFileCodes.includes(String(error.code))) throw error;
    return null;
  }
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
 */
export function getRepositoryFolders(path: string) {
  const folders = getFolders(path);
  const findRoot = (files: string[]) =>
    folders.findIndex((folder) =>
      files.some((file) => existsSync(join(folder, file))),
    );
  const gitRoot = findRoot([".git"]);
  const root = gitRoot === -1 ? findRoot(Object.keys(lockFiles)) : gitRoot;
  return folders.slice(0, Math.max(root, 0) + 1);
}

/**
 * What is in a folder. A folder that nobody can open is empty, such as the data
 * of a database that belongs to another user.
 */
export function readFolder(path: string) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    if (!("code" in error)) throw error;
    if (error.code !== "EACCES" && error.code !== "EPERM") throw error;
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
