import { randomUUID } from "node:crypto";
import {
  accessSync,
  chmodSync,
  closeSync,
  constants,
  existsSync,
  lstatSync,
  openSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { refreshLocks } from "./lock.ts";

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
  // Many files in a row can take longer than a lock stays fresh.
  refreshLocks();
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

/** The path of the file itself when the path is a link. */
export function getTarget(path: string) {
  return existsSync(path) ? realpathSync(path) : path;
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
  // A new file in its place needs only the folder. But a file that nobody can
  // write must stay as it is. Throws for a folder too, and changes nothing.
  if (existsSync(path)) {
    closeSync(openSync(path, "r+"));
  }
  checkFolderAccess(dirname(getTarget(path)));
}

/** On Windows, another program can have a file open for a moment. */
const RENAME_TIMEOUT = 1_000;
const RENAME_INTERVAL = 50;
const openFileCodes = ["EPERM", "EBUSY", "EACCES"];

function isOpenFileError(error: unknown) {
  if (process.platform !== "win32") return false;
  if (!(error instanceof Error)) return false;
  return "code" in error && openFileCodes.includes(String(error.code));
}

function renameFile(path: string, newPath: string) {
  refreshLocks();
  const end = performance.now() + RENAME_TIMEOUT;
  while (true) {
    try {
      return renameSync(path, newPath);
    } catch (error) {
      if (!isOpenFileError(error)) throw error;
      if (performance.now() >= end) throw error;
    }
    // Waits without a promise, because no signal may stop a change here.
    const array = new Int32Array(new SharedArrayBuffer(4));
    Atomics.wait(array, 0, 0, RENAME_INTERVAL);
  }
}

/** Creates a file with exactly this mode, or with the normal one. */
export function createFile(path: string, data: string | Buffer, mode?: number) {
  refreshLocks();
  writeFileSync(path, data, { flag: "wx", mode });
  if (mode == null) return;
  // The mode of a new file has fewer rights in the shell of some people.
  chmodSync(path, mode & 0o7777);
}

export interface PreparedFile extends Disposable {
  /** Where the new file is until it goes to its place. */
  path: string;
  /** Puts the new file in its place. This needs no space on the disk. */
  replace: () => void;
}

/**
 * Creates a new file next to its place. So the old one is never empty or half
 * written, also when the disk is full. `replace` replaces a link too, so use
 * `getTarget` to keep it.
 */
export function prepareFile(
  path: string,
  create: (newPath: string) => void,
): PreparedFile {
  // A person sees where it comes from, and tools ignore a name without an
  // ending that they know.
  const newPath = join(dirname(path), `.ariakit-${randomUUID()}`);
  const dispose = () => {
    try {
      rmSync(newPath, { force: true });
    } catch {
      // On Windows, another program can have it open. Nobody needs this file.
    }
  };
  const run = (step: () => void) => {
    try {
      step();
    } catch (error) {
      if (error instanceof Error && "syscall" in error) {
        // A person does not know the new path, and a full disk has no path.
        Object.assign(error, { path });
      }
      throw error;
    }
  };
  try {
    run(() => create(newPath));
  } catch (error) {
    dispose();
    throw error;
  }
  return {
    path: newPath,
    replace: () => run(() => renameFile(newPath, path)),
    [Symbol.dispose]: dispose,
  };
}

/**
 * Removes a file, if there is one. For a file that is in use, the error of
 * `rmSync` has no reason.
 */
export function removeFile(path: string) {
  refreshLocks();
  try {
    unlinkSync(path);
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    if (!("code" in error)) throw error;
    if (error.code !== "ENOENT") throw error;
  }
}

/** Writes a file in one step, so that nobody ever sees a half one. */
export function replaceFile(path: string, data: string, mode?: number) {
  using file = prepareFile(path, (newPath) => createFile(newPath, data, mode));
  file.replace();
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

/** The first of these folders that has a `package.json`. */
export function findPackageFolder(folders: string[]) {
  return folders.find((folder) => existsSync(join(folder, "package.json")));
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
