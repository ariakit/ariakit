// What CI does with the Plus examples, which are in a private repository. The
// logs are public, so nothing here prints the output of Git or a private file.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  getFilesByHash,
  getRecordedCommit,
  git,
  isAncestor,
  isGitError,
  PLUS_DIR,
} from "./plus-git.ts";

const PLUS_REPOSITORY = "ariakit/plus";

// From https://api.github.com/meta, so nobody else can answer as GitHub.
const hostKey =
  "github.com ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl";

/** Access to the private repository, until the end of its block. */
export interface PlusAccess extends Disposable {
  url: string;
  env: Record<string, string>;
}

/** Writes the key to a file, because SSH cannot read it from somewhere else. */
export function openAccess(key: string): PlusAccess {
  const dir = mkdtempSync(join(tmpdir(), "ariakit-plus-"));
  const keyFile = join(dir, "key");
  const hostsFile = join(dir, "known_hosts");
  writeFileSync(keyFile, `${key.trim()}\n`, { mode: 0o600 });
  writeFileSync(hostsFile, `${hostKey}\n`);
  const options = [
    "IdentitiesOnly=yes",
    "IdentityAgent=none",
    "StrictHostKeyChecking=yes",
    `UserKnownHostsFile=${hostsFile}`,
  ].map((option) => `-o ${option}`);
  return {
    url: `git@github.com:${PLUS_REPOSITORY}.git`,
    env: {
      GIT_SSH_COMMAND: `ssh -F /dev/null -i ${keyFile} ${options.join(" ")}`,
    },
    [Symbol.dispose]: () => rmSync(dir, { recursive: true }),
  };
}

/** A failure whose message everybody can read. */
export class PlusCheckError extends Error {}

function assertRecordedCommit(root: string, ref?: string) {
  const commit = getRecordedCommit(root, ref);
  if (commit) return commit;
  throw new PlusCheckError(`${PLUS_DIR} must be a submodule`);
}

/** Fetches a private commit, which its author can forget to push. */
function fetchPrivate(dir: string, { env }: PlusAccess, args: string[]) {
  try {
    git(dir, ["fetch", "--quiet", ...args], env);
  } catch (cause) {
    if (!isGitError(cause) || !/not our ref/.test(cause.stderr)) throw cause;
    throw new PlusCheckError(
      `The private repository does not have the commit that ${PLUS_DIR} records. Push the private part first: git -C ${PLUS_DIR} push`,
      { cause },
    );
  }
}

/** Gets the private files for a job, in the version that the commit records. */
export function fetchPlusFiles(root: string, access: PlusAccess) {
  const commit = assertRecordedCommit(root, "HEAD");
  const dir = join(root, PLUS_DIR);
  git(root, ["init", "--quiet", dir]);
  // The last step of actions/checkout reads the address of each submodule.
  git(dir, ["remote", "add", "origin", access.url]);
  fetchPrivate(dir, access, ["--depth=1", access.url, commit]);
  git(dir, ["checkout", "--quiet", "--detach", commit]);
  return commit;
}

/** Fetches the private main and a commit into a repository without files. */
function fetchHistory(commit: string, access: PlusAccess) {
  const dir = mkdtempSync(join(tmpdir(), "ariakit-plus-history-"));
  git(dir, ["init", "--quiet", "--bare"]);
  fetchPrivate(dir, access, [access.url, "+main:main", commit]);
  return {
    dir,
    [Symbol.dispose]: () => rmSync(dir, { recursive: true }),
  };
}

/**
 * Fails when a pull request adds a private file to the public repository, such
 * as after a copy into the wrong folder. The message has only its public path.
 */
export function assertNoPrivateFiles(
  root: string,
  ref: string,
  history: { dir: string; commit: string },
) {
  const publicFiles = getFilesByHash(root, ref);
  // A private example can have a copy of a file that is public already.
  const filesBefore = getFilesByHash(root, `${ref}^1`);
  const privateFiles = getFilesByHash(history.dir, history.commit);
  const paths = Array.from(privateFiles.keys())
    .filter((hash) => !filesBefore.has(hash))
    .map((hash) => publicFiles.get(hash))
    .filter((path) => path != null);
  if (!paths.length) return;
  throw new PlusCheckError(
    `These public files are the same as a private one of a Plus example:\n${paths.join("\n")}`,
  );
}

/** The private part of a pull request. */
export interface PlusChange {
  commit: string;
  base: string;
  description: string;
  url: string;
}

function getCount(count: number, name: string) {
  return `${count} ${name}${count === 1 ? "" : "s"}`;
}

/**
 * Checks the private part of a pull request. `ref` is the merge commit that
 * GitHub makes for its tests, so its first parent is the newest public main.
 * Returns null when the pull request changes no Plus example.
 */
export function checkPlusChange(
  root: string,
  ref: string,
  access: PlusAccess | null,
): PlusChange | null {
  const commit = assertRecordedCommit(root, ref);
  const base = getRecordedCommit(root, `${ref}^1`);
  if (!access) {
    if (commit === base) return null;
    throw new PlusCheckError(
      "This pull request changes the Plus examples, but its run has no key to read them.",
    );
  }
  using history = fetchHistory(commit, access);
  assertNoPrivateFiles(root, ref, { dir: history.dir, commit });
  if (commit === base) return null;
  const { dir } = history;
  const needed = ["main", ...(base ? [base] : [])];
  if (!needed.every((other) => isAncestor(dir, other, commit))) {
    const isOlder = isAncestor(dir, commit, "main");
    throw new PlusCheckError(
      isOlder
        ? `This pull request goes back to an older commit of the Plus examples. To revert a change, run "pnpm plus revert <commit>", which also reverts the private part. When you did not want to change them, run "pnpm plus main".`
        : `The private main has newer commits. Run "pnpm plus main", and push again.`,
    );
  }
  const from = base ?? "main";
  const commits = git(dir, ["rev-list", "--count", `${from}..${commit}`]);
  const files = git(dir, ["diff", "--name-only", from, commit]);
  return {
    commit,
    base: git(dir, ["rev-parse", from]),
    description: [
      getCount(Number(commits), "private commit"),
      getCount(files.split("\n").filter(Boolean).length, "file"),
    ].join(", "),
    url: `https://github.com/${PLUS_REPOSITORY}/compare/${from}...${commit}`,
  };
}

/**
 * Moves the private main to the commit that the public one records, and deletes
 * the private branches that are in it. Git refuses the move when it would lose
 * a commit. Returns what it did.
 */
export function mergePlusChange(root: string, access: PlusAccess) {
  const { url, env } = access;
  const commit = assertRecordedCommit(root, "HEAD");
  using history = fetchHistory(commit, access);
  const { dir } = history;
  // Two merges can come so close that the newer one is done first.
  const isMerged = isAncestor(dir, commit, "main");
  if (!isMerged) {
    git(dir, ["push", "--quiet", url, `${commit}:refs/heads/main`], env);
  }
  git(dir, ["fetch", "--quiet", url, "+refs/heads/*:refs/remotes/plus/*"], env);
  const merged = git(dir, [
    "for-each-ref",
    "--format=%(refname:lstrip=3):%(objectname)",
    `--merged=${isMerged ? "main" : commit}`,
    "refs/remotes/plus",
  ])
    .split("\n")
    .filter((branch) => branch && !branch.startsWith("main:"));
  if (merged.length) {
    // A branch stays when somebody pushed to it since the fetch.
    const leases = merged.map(
      (branch) => `--force-with-lease=refs/heads/${branch}`,
    );
    const refs = merged.map((branch) => `:refs/heads/${branch.split(":")[0]}`);
    git(dir, ["push", "--quiet", ...leases, url, ...refs], env);
  }
  return { commit, isMoved: !isMerged, deletedBranches: merged.length };
}
