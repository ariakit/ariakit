// Works with the Plus examples in `app/src/plus`, which are in a private
// repository. `pnpm plus --help` lists the commands. It needs no packages, so
// it also runs before `pnpm install`.
import { createHash } from "node:crypto";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempDisposableSync,
  readFileSync,
  renameSync,
} from "node:fs";
import { join } from "node:path";
import type { GitError } from "./plus-git.ts";
import {
  getFilesByHash,
  getLooseFiles,
  getPlusUrl,
  getRecordedCommit,
  git,
  gitSucceeds,
  hasCommit,
  hasPlusFiles,
  isAncestor,
  isGitError,
  PLUS_DIR,
  tryGit,
} from "./plus-git.ts";

const help = `The Plus examples and components are in ${PLUS_DIR}, a private repository inside this one.

  pnpm plus                  Gets the folder, on the same branch as this checkout
  pnpm plus main             Brings the newest main into both repositories
  pnpm plus revert <commit>  Reverts a commit of main in both repositories
  pnpm plus remove           Empties the folder, before you remove the worktree

To change one, commit in ${PLUS_DIR} first, then commit here. One
"git push" here sends both. The public commit has only the id of the private one.`;

/** Something that the person must do first. It needs no stack. */
export class PlusError extends Error {}

/** GitHub says "not found" for a private repository without access. */
const noAccess =
  /not found|denied|forbidden|\b40[134]\b|authentication|could not read username/i;

/**
 * Creates one private clone for all worktrees of this repository, and brings
 * its branches up to date. Each worktree gets a worktree of the clone, so a
 * private branch survives when somebody removes its worktree. Returns null
 * without access.
 */
function updateStore(root: string) {
  const args = ["rev-parse", "--path-format=absolute", "--git-common-dir"];
  const store = join(git(root, args), "plus.git");
  const fetchBranches = (dir: string) => {
    const error = tryGit(dir, ["fetch", "--quiet", "--prune", "origin"]);
    if (!error) return true;
    if (noAccess.test(error.stderr)) return false;
    throw error;
  };
  if (existsSync(store)) return fetchBranches(store) ? store : null;
  // In a folder of its own first, because another worktree can do the same now,
  // and a stop in the middle must not leave half of a clone.
  using temp = mkdtempDisposableSync(`${store}-`);
  git(root, ["init", "--quiet", "--bare", temp.path]);
  git(temp.path, ["remote", "add", "origin", getPlusUrl(root)]);
  // The first push of a branch needs no "--set-upstream".
  git(temp.path, ["config", "push.autoSetupRemote", "true"]);
  if (!fetchBranches(temp.path)) return null;
  if (!existsSync(store)) {
    renameSync(temp.path, store);
  }
  return store;
}

function fetchCommit(store: string, commit: string) {
  if (hasCommit(store, commit)) return;
  try {
    git(store, ["fetch", "--quiet", "origin", commit]);
  } catch (cause) {
    throw new PlusError(
      `The private repository does not have the commit ${commit}. Its author must push it.`,
      { cause },
    );
  }
}

function getBranch(dir: string) {
  return git(dir, ["branch", "--show-current"]);
}

function assertNoPlusChanges(root: string) {
  if (!hasPlusFiles(root)) return;
  if (!git(join(root, PLUS_DIR), ["status", "--porcelain"])) return;
  throw new PlusError(`Commit your changes in ${PLUS_DIR} first.`);
}

function assertNoChanges(root: string, ...options: string[]) {
  const args = ["status", "--porcelain", "--untracked-files=no", ...options];
  if (!git(root, args)) return;
  throw new PlusError("Commit your changes first, also the Plus folder.");
}

/** Fails when a commit of the folder would get lost without its history. */
function assertNoLooseCommits(plus: string) {
  if (getBranch(plus)) return;
  if (git(plus, ["for-each-ref", "--count=1", "--contains", "HEAD"])) return;
  throw new PlusError(
    `${PLUS_DIR} has a commit that is on no branch. Keep it first: git -C ${PLUS_DIR} switch --create <name>`,
  );
}

function switchTo(plus: string, args: string[]) {
  assertNoLooseCommits(plus);
  const error = tryGit(plus, ["switch", "--quiet", ...args]);
  if (!error) return;
  if (/already (?:used|checked out)/.test(error.stderr)) {
    throw new PlusError(
      `Another worktree has this private branch. Run "pnpm plus" there first. Git says: ${error.stderr.trim()}`,
    );
  }
  throw new PlusError(
    `Git cannot switch the branch in ${PLUS_DIR}: ${error.stderr.trim()}`,
  );
}

/** Puts the private folder on the branch, with the recorded commit in it. */
function switchBranch(plus: string, branch: string, recorded: string) {
  const current = getBranch(plus);
  if (current !== branch) {
    const ref = `refs/heads/${branch}`;
    if (gitSucceeds(plus, ["rev-parse", "--verify", ref])) {
      switchTo(plus, [branch]);
    } else if (!current && isAncestor(plus, recorded, "HEAD")) {
      // Also keeps commits that somebody made without a branch.
      git(plus, ["switch", "--quiet", "--create", branch]);
    } else {
      switchTo(plus, ["--create", branch, recorded]);
    }
  }
  if (isAncestor(plus, recorded, "HEAD")) return;
  if (!isAncestor(plus, "HEAD", recorded)) {
    throw new PlusError(
      `The branch ${branch} in ${PLUS_DIR} does not have the commit ${recorded}, which this checkout records. Bring it in there, and commit the folder here.`,
    );
  }
  git(plus, ["merge", "--quiet", "--ff-only", recorded]);
}

/**
 * Gets the private folder, or updates it to the commit that this checkout
 * records. Returns false without access, and then the folder stays empty.
 */
export function setUpPlus(root: string) {
  const recorded = getRecordedCommit(root);
  if (!recorded) {
    throw new PlusError(`This commit has no ${PLUS_DIR} yet. Bring in main.`);
  }
  const plus = join(root, PLUS_DIR);
  const looseFiles = hasPlusFiles(root) ? [] : getLooseFiles(root);
  if (looseFiles.length) {
    throw new PlusError(
      `${PLUS_DIR} has files that are in no repository. Move them away first: ${looseFiles.join(", ")}`,
    );
  }
  const store = updateStore(root);
  if (!store) return false;
  fetchCommit(store, recorded);
  // Git then pushes the private folder before the public one, and stops when
  // that fails.
  git(root, ["config", "push.recurseSubmodules", "on-demand"]);
  if (!hasPlusFiles(root)) {
    git(store, ["worktree", "prune"]);
    git(store, ["worktree", "add", "--quiet", "--detach", plus, recorded]);
  }
  const branch = getBranch(root);
  if (branch && branch !== "main") {
    switchBranch(plus, branch, recorded);
  } else if (getBranch(plus) || git(plus, ["rev-parse", "HEAD"]) !== recorded) {
    // Another worktree can then have the private branch.
    switchTo(plus, ["--detach", recorded]);
  }
  return true;
}

function getUnmergedFiles(root: string) {
  const files = git(root, ["diff", "--name-only", "--diff-filter=U"]);
  return files.split("\n").filter(Boolean);
}

/** Stops after an error of a merge or a revert that is no conflict. */
function assertConflict(root: string, error: GitError | null) {
  if (!error) return;
  if (getUnmergedFiles(root).length) return;
  throw new PlusError(`Git stopped, and committed nothing: ${error.stderr}`);
}

interface FinishParams {
  hasPlusPart: boolean;
  /** What to do after the person solved the conflicts. */
  next: string;
  commit: () => void;
}

/**
 * Records the private commit of the folder, and commits. The number is always a
 * conflict when both sides changed it, and the folder has the right one
 * already.
 */
function finish(root: string, { hasPlusPart, next, commit }: FinishParams) {
  if (hasPlusPart) {
    git(root, ["add", PLUS_DIR]);
  }
  const files = getUnmergedFiles(root);
  if (files.length) {
    throw new PlusError(
      `Solve the conflicts in these files, and then ${next}:\n${files.join("\n")}`,
    );
  }
  commit();
}

function assertBranch(root: string) {
  const branch = getBranch(root);
  if (branch && branch !== "main") return;
  throw new PlusError("Create a branch first.");
}

function assertAccess(hasAccess: boolean) {
  if (hasAccess) return;
  throw new PlusError("This needs access to the private repository.");
}

/** Finds a commit in the history, of which a clone can have only the end. */
function findCommit(root: string, args: string[]) {
  try {
    return git(root, args);
  } catch (cause) {
    if (!isGitError(cause)) throw cause;
    const reason = cause.stderr.trim();
    throw new PlusError(
      `Git does not find a commit that this needs. When this clone has only the newest commits, run "git fetch --unshallow".${reason && `\n${reason}`}`,
      { cause },
    );
  }
}

/** Brings the newest main into both repositories. */
export function mergeMain(root: string) {
  assertBranch(root);
  assertNoPlusChanges(root);
  // After a conflict there, the folder has a commit that nothing records yet.
  assertNoChanges(root, "--ignore-submodules=all");
  git(root, ["fetch", "--quiet", "origin", "main"]);
  const main = git(root, ["rev-parse", "FETCH_HEAD"]);
  const recorded = getRecordedCommit(root, main);
  const own = getRecordedCommit(root);
  const base = findCommit(root, ["merge-base", "HEAD", main]);
  const isChanged = own !== getRecordedCommit(root, base);
  // A branch from before the folder has no private part.
  const hasPlusPart = !!recorded && !!own && (isChanged || hasPlusFiles(root));
  if (hasPlusPart) {
    assertAccess(setUpPlus(root));
    const plus = join(root, PLUS_DIR);
    fetchCommit(plus, recorded);
    if (
      !gitSucceeds(plus, ["merge", "--quiet", "-m", "Merge main", recorded])
    ) {
      throw new PlusError(
        `Solve the conflicts in ${PLUS_DIR}, commit there, and run "pnpm plus main" again.`,
      );
    }
  }
  if (isAncestor(root, main, "HEAD")) {
    // Somebody merged it here already, and kept the old number.
    if (hasPlusPart && git(root, ["status", "--porcelain", "--", PLUS_DIR])) {
      git(root, ["add", PLUS_DIR]);
      git(root, ["commit", "--quiet", "-m", "Merge main of the Plus examples"]);
    }
    return;
  }
  // The commit comes after the right number is there.
  const args = ["merge", "--quiet", "--no-ff", "--no-commit", main];
  assertConflict(root, tryGit(root, args));
  finish(root, {
    hasPlusPart,
    next: `run "git commit"`,
    commit: () => git(root, ["commit", "--quiet", "--no-edit"]),
  });
}

/** Reverts a commit of the public main, and its private part. */
export function revertCommit(root: string, ref: string) {
  assertBranch(root);
  assertNoPlusChanges(root);
  assertNoChanges(root);
  const commit = findCommit(root, ["rev-parse", "--verify", `${ref}^{commit}`]);
  const parent = findCommit(root, ["rev-parse", "--verify", `${commit}^`]);
  const subject = git(root, ["show", "--no-patch", "--format=%s", commit]);
  const message = `Revert "${subject}"`;
  const after = getRecordedCommit(root, commit);
  const before = getRecordedCommit(root, parent);
  const isPlusChange = !!after && !!before && after !== before;
  if (isPlusChange) {
    assertAccess(setUpPlus(root));
  }
  // First, because Git can refuse it, and then nothing must change.
  const error = tryGit(root, ["revert", "--no-commit", commit]);
  assertConflict(root, error);
  if (isPlusChange) {
    const plus = join(root, PLUS_DIR);
    fetchCommit(plus, after);
    fetchCommit(plus, before);
    // One commit with the whole private change, also when it had more of them.
    const tree = `${after}^{tree}`;
    const args = ["commit-tree", tree, "-p", before, "-m", subject];
    if (tryGit(plus, ["revert", "--no-commit", git(plus, args)])) {
      throw new PlusError(
        `Solve the conflicts in ${PLUS_DIR}, and commit there. Then run "git add ${PLUS_DIR}" and "git commit" here.`,
      );
    }
    // The private commits can end with the same files that they started with.
    git(plus, ["commit", "--quiet", "--allow-empty", "-m", message]);
  }
  finish(root, {
    hasPlusPart: hasPlusFiles(root),
    next: `run "git revert --continue"`,
    commit: () =>
      git(root, [
        "commit",
        "--quiet",
        "-m",
        message,
        "-m",
        `This reverts commit ${commit}.`,
      ]),
  });
}

/** Returns the hash that Git gives to a file, or null when there is no file. */
function getFileHash(path: string) {
  if (!lstatSync(path, { throwIfNoEntry: false })?.isFile()) return null;
  const content = readFileSync(path);
  return createHash("sha1")
    .update(`blob ${content.length}\0`)
    .update(content)
    .digest("hex");
}

/** Fails when a staged file is the same as a private one. */
function assertNoPrivateFiles(root: string) {
  const privateFiles = getFilesByHash(join(root, PLUS_DIR), "HEAD");
  // A private example can have a copy of a public file.
  const publicFiles = getFilesByHash(root, "HEAD");
  const isPrivate = (hash: string | null | undefined) =>
    !!hash && privateFiles.has(hash) && !publicFiles.has(hash);
  const args = ["diff", "--cached", "--raw", "--no-abbrev", "--diff-filter=d"];
  // Each file has two parts: its modes and hashes, and its path.
  const parts = git(root, [...args, "--no-renames", "-z"]).split("\0");
  const paths = parts.filter((path, i) => {
    if (i % 2 === 0) return false;
    // Lefthook formats the files before this check, but it stages the result
    // only after its last job. Until then, only the folder has the new text.
    return (
      isPrivate(parts[i - 1]?.split(" ")[3]) ||
      isPrivate(getFileHash(join(root, path)))
    );
  });
  if (!paths.length) return;
  throw new PlusError(
    `These files are the same as a private one in ${PLUS_DIR}, and this repository is public. Unstage them:\n${paths.join("\n")}`,
  );
}

/** Fails when a commit would record the private work of another branch. */
function assertSameBranch(root: string) {
  const args = ["diff", "--cached", "--name-only", "--", PLUS_DIR];
  if (!git(root, args)) return;
  // A merge of main by hand brings its number, and not the one of the folder.
  if (gitSucceeds(root, ["rev-parse", "--verify", "MERGE_HEAD"])) {
    const merged = getRecordedCommit(root, "MERGE_HEAD");
    if (merged === getRecordedCommit(root)) return;
  }
  const branch = getBranch(root);
  const plusBranch = getBranch(join(root, PLUS_DIR));
  // The folder has no branch next to main.
  if (!branch || branch === "main" || branch === plusBranch) return;
  throw new PlusError(
    `${PLUS_DIR} is on ${plusBranch ? `the branch ${plusBranch}` : "no branch"}, and this checkout is on ${branch}. Run "git restore --staged ${PLUS_DIR}", and then "pnpm plus".`,
  );
}

/**
 * Checks what the next commit has, for the hook before it. Nobody can take back
 * a push of a private file to the public repository.
 */
export function checkStagedFiles(root: string) {
  if (!hasPlusFiles(root)) return;
  assertNoPrivateFiles(root);
  assertSameBranch(root);
}

/**
 * Empties the folder, so that Git can remove the worktree of the checkout. It
 * refuses to remove one with a submodule, and with "--force" it also deletes
 * private changes without a commit.
 */
export function removePlus(root: string) {
  if (!hasPlusFiles(root)) return;
  assertNoPlusChanges(root);
  const plus = join(root, PLUS_DIR);
  assertNoLooseCommits(plus);
  const store = git(plus, [
    "rev-parse",
    "--path-format=absolute",
    "--git-common-dir",
  ]);
  git(store, ["worktree", "remove", plus]);
  // Git expects the folder of a submodule, also when it is empty.
  mkdirSync(plus);
}

function run(root: string, [command, ...args]: string[]) {
  if (command === "--help" || command === "help") {
    console.log(help);
    return;
  }
  if (!command) {
    if (!setUpPlus(root)) {
      console.log(
        `You have no access to the Plus examples, so ${PLUS_DIR} stays empty. Everything else works without them.`,
      );
      return;
    }
    const branch = getBranch(join(root, PLUS_DIR));
    console.log(
      `${PLUS_DIR} is ready${branch ? ` on the branch ${branch}` : ""}.`,
    );
    return;
  }
  if (command === "main" && !args.length) {
    mergeMain(root);
    console.log("Both repositories have the newest main.");
    return;
  }
  if (command === "remove" && !args.length) {
    removePlus(root);
    console.log(`${PLUS_DIR} is empty. The private branches stay.`);
    return;
  }
  // For the hook before a commit.
  if (command === "check" && !args.length) {
    checkStagedFiles(root);
    return;
  }
  const [commit] = args;
  if (command === "revert" && commit && args.length === 1) {
    revertCommit(root, commit);
    console.log("Reverted. One push sends it.");
    return;
  }
  throw new PlusError(help);
}

if (import.meta.main) {
  try {
    run(
      git(process.cwd(), ["rev-parse", "--show-toplevel"]),
      process.argv.slice(2),
    );
  } catch (error) {
    if (!(error instanceof PlusError)) throw error;
    console.error(error.message);
    process.exitCode = 1;
  }
}
