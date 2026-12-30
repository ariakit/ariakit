import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

/**
 * The folder with the Plus examples. It is a Git submodule: the public
 * repository records only the id of a commit of the private one.
 */
export const PLUS_DIR = "app/src/plus";

export interface GitError extends Error {
  stderr: string;
}

export function isGitError(error: unknown): error is GitError {
  return error instanceof Error && "stderr" in error;
}

/**
 * Runs Git in a folder, and returns its output. It never asks for a password.
 */
export function git(
  dir: string,
  args: string[],
  env: Record<string, string> = {},
) {
  return execFileSync("git", ["-C", dir, ...args], {
    encoding: "utf8",
    env: {
      ...process.env,
      GIT_DIR: undefined,
      GIT_WORK_TREE: undefined,
      GIT_TERMINAL_PROMPT: "0",
      ...env,
    },
    maxBuffer: 100_000_000,
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

/** Runs Git, and returns its error, or null after a success. */
export function tryGit(dir: string, args: string[]): GitError | null {
  try {
    git(dir, args);
    return null;
  } catch (error) {
    if (isGitError(error)) return error;
    throw error;
  }
}

/** Whether a command of Git ends without an error. */
export function gitSucceeds(dir: string, args: string[]) {
  return !tryGit(dir, args);
}

/** Whether the second commit has all changes of the first one. */
export function isAncestor(dir: string, commit: string, descendant: string) {
  return gitSucceeds(dir, ["merge-base", "--is-ancestor", commit, descendant]);
}

export function hasCommit(dir: string, commit: string) {
  return gitSucceeds(dir, ["cat-file", "-e", `${commit}^{commit}`]);
}

/**
 * Returns the private commit that a public one records, or that the next one
 * will record. A commit from before the folder has none.
 */
export function getRecordedCommit(root: string, ref?: string) {
  const args = ref ? ["ls-tree", ref] : ["ls-files", "--stage"];
  const line = git(root, [...args, "--", PLUS_DIR]);
  return line.match(/^160000 (?:commit )?([\da-f]{40})\s/)?.[1];
}

/** Whether the checkout has the private files. */
export function hasPlusFiles(root: string) {
  return existsSync(join(root, PLUS_DIR, ".git"));
}

/** The files in the folder when no private repository is there. */
export function getLooseFiles(root: string) {
  const dir = join(root, PLUS_DIR);
  return existsSync(dir) ? readdirSync(dir) : [];
}

/**
 * Returns the address of the private repository. `.gitmodules` has a path from
 * the public one, so it works with HTTPS, with SSH, and behind a proxy.
 */
export function getPlusUrl(root: string) {
  const key = `submodule.${PLUS_DIR}.url`;
  const path = git(root, ["config", "--file", ".gitmodules", "--get", key]);
  if (!path.startsWith("../")) return path;
  const origin = git(root, ["remote", "get-url", "origin"]);
  return origin.replace(/[^/:]+\/*$/, path.slice("../".length));
}

/** Returns the paths of all files of a commit by the hash of their content. */
export function getFilesByHash(dir: string, ref: string) {
  const files = new Map<string, string>();
  const entries = git(dir, ["ls-tree", "-r", "-l", "-z", ref]).split("\0");
  for (const entry of entries) {
    const match = entry.match(/^\d+ blob ([\da-f]+)\s+(\d+)\t(.+)$/s);
    if (!match) continue;
    const [, hash = "", size, path = ""] = match;
    // Many repositories have the same tiny files, such as an empty one.
    if (Number(size) < 100) continue;
    files.set(hash, path);
  }
  return files;
}
