import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";

export interface GetPerfBaselineCommitParams {
  merge: string;
  parents: string[];
  head: string;
}

export interface RunPerfBaselineCommitParams {
  merge: string;
  head: string;
  output: string;
  cwd?: string;
}

/**
 * Returns the commit that the perf baseline builds for a pull request run.
 *
 * The current side builds the pull request merge commit, which GitHub creates
 * as "Merge <head> into <base branch tip>". Its first parent is the base commit
 * that the current build contains. `pull_request.base.sha` can stay on an older
 * commit after the base branch moves, so a baseline built from it credits newer
 * base branch commits to the pull request.
 */
export function getPerfBaselineCommit({
  merge,
  parents,
  head,
}: GetPerfBaselineCommitParams) {
  const [base, mergedHead] = parents;
  if (parents.length !== 2 || !base || !mergedHead) {
    throw new Error(
      `Expected ${merge} to be a pull request merge commit with two parents, but it has ${parents.length}.`,
    );
  }
  if (mergedHead !== head) {
    throw new Error(
      `Expected the second parent of ${merge} to be the pull request head ${head}, but it is ${mergedHead}.`,
    );
  }
  return base;
}

function readCommitParents(commit: string, cwd?: string) {
  const output = execFileSync(
    "git",
    ["show", "--no-patch", "--format=%P", commit],
    { cwd, encoding: "utf-8" },
  );
  return output.split(/\s+/).filter(Boolean);
}

/**
 * Writes the perf baseline commit of a pull request merge commit to a GitHub
 * Actions output file as `sha`. The checkout must include the merge commit's
 * parents, such as a checkout with `fetch-depth: 2`.
 */
export function runPerfBaselineCommit({
  merge,
  head,
  output,
  cwd,
}: RunPerfBaselineCommitParams) {
  const parents = readCommitParents(merge, cwd);
  const commit = getPerfBaselineCommit({ merge, parents, head });
  appendFileSync(output, `sha=${commit}\n`);
  console.log(`Perf baseline commit: ${commit} (first parent of ${merge})`);
}
