import { execFileSync } from "node:child_process";
import { mkdtempDisposableSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  getPerfBaselineCommit,
  runPerfBaselineCommit,
} from "./perf-baseline.ts";

// Commits of the pull request merge ref that showed the problem.
// https://github.com/ariakit/ariakit/actions/runs/48451074494
const merge = "056c99fa142089d7126f2901f4f29c295225e90f";
const baseTip = "7d40628fb16b7a49187dcb5e78b9bd8fc5aa5e06";
const head = "7741c8a3725b48d5b08bc09b41fa9cd76391ef5a";
const branchPoint = "bbad288647d289c054e86c807dab2fa7dae50bf9";

// Git exports repository variables such as `GIT_DIR` to hooks and to
// `rebase --exec` commands. Left in place, they would point the fixture and the
// tested code at the caller's repository.
const localGitVariables = execFileSync(
  "git",
  ["rev-parse", "--local-env-vars"],
  { encoding: "utf-8" },
)
  .split("\n")
  .filter(Boolean);

// Keep the fixture repository independent of the user's Git config, such as
// commit signing or hooks.
const fixtureGitEnv = {
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "Ariakit",
  GIT_AUTHOR_EMAIL: "ariakit@example.com",
  GIT_COMMITTER_NAME: "Ariakit",
  GIT_COMMITTER_EMAIL: "ariakit@example.com",
};

beforeEach(() => {
  for (const name of localGitVariables) {
    vi.stubEnv(name, undefined);
  }
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

function git(cwd: string, ...args: string[]) {
  return execFileSync("git", args, {
    cwd,
    env: { ...process.env, ...fixtureGitEnv },
    encoding: "utf-8",
    stdio: "pipe",
  }).trim();
}

function commit(cwd: string, message: string) {
  git(cwd, "commit", "--allow-empty", "-m", message);
  return git(cwd, "rev-parse", "HEAD");
}

test("writes the base branch tip that the merge commit contains", () => {
  using directory = mkdtempDisposableSync(join(tmpdir(), "perf-baseline-"));
  const origin = join(directory.path, "origin");
  const checkout = join(directory.path, "checkout");
  const output = join(directory.path, "output");
  git(directory.path, "init", "--initial-branch=main", origin);
  // The pull request branches from this commit, like `pull_request.base.sha`.
  commit(origin, "Base");
  git(origin, "switch", "--create", "feature");
  const pullRequestHead = commit(origin, "Pull request");
  git(origin, "switch", "main");
  const newerBase = commit(origin, "Newer base");
  // GitHub creates the merge ref the same way: base tip first, head second.
  git(origin, "merge", "--no-ff", "--no-edit", "feature");
  const mergeCommit = git(origin, "rev-parse", "HEAD");
  // Match the shallow checkout in the workflow job.
  git(
    directory.path,
    "clone",
    "--depth=2",
    "--branch=main",
    `file://${origin}`,
    checkout,
  );
  vi.spyOn(console, "log").mockImplementation(() => {});

  runPerfBaselineCommit({
    merge: mergeCommit,
    head: pullRequestHead,
    output,
    cwd: checkout,
  });

  expect(readFileSync(output, "utf-8")).toBe(`sha=${newerBase}\n`);
});

test("rejects a commit that is not a merge commit", () => {
  expect(() =>
    getPerfBaselineCommit({ merge: head, parents: [branchPoint], head }),
  ).toThrow(
    `Expected ${head} to be a pull request merge commit with two parents, but it has 1.`,
  );
});

test("rejects a merge commit of another pull request head", () => {
  expect(() =>
    getPerfBaselineCommit({ merge, parents: [baseTip, branchPoint], head }),
  ).toThrow(
    `Expected the second parent of ${merge} to be the pull request head ${head}, but it is ${branchPoint}.`,
  );
});
