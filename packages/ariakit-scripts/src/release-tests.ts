import { appendFileSync, readdirSync } from "node:fs";
import { fetchGitHubJSON, isRecord } from "./ci.ts";
import type { GitHubOptions } from "./ci.ts";

/** These workflows run the tests of the packages and the app on main. */
export const TEST_WORKFLOWS = ["ci.yml", "main.yml"] as const;

const POLL_INTERVAL = 30_000;

// GitHub sometimes fails for a few minutes, but the tests go on.
const MAX_FAILED_POLLS = 10;

interface WaitForTestsOptions extends GitHubOptions {
  /** The commit to release. */
  commit: string;
}

interface GetReleaseOptions extends WaitForTestsOptions {
  /** The folder with the changesets. */
  changesets: string;
}

export interface RunReleaseTestsOptions extends GetReleaseOptions {
  /** The file for the outputs of the step. */
  output: string;
}

async function fetchRun(
  { commit, ...options }: WaitForTestsOptions,
  workflow: string,
) {
  const params = new URLSearchParams({
    branch: "main",
    event: "push",
    head_sha: commit,
    per_page: "1",
  });
  const path = `actions/workflows/${workflow}/runs?${params}`;
  const response = await fetchGitHubJSON(options, path);
  if (!isRecord(response) || !Array.isArray(response.workflow_runs)) {
    throw new Error(`GitHub API did not return a list: ${path}`);
  }
  return response.workflow_runs.find(isRecord);
}

async function fetchTestResult(options: WaitForTestsOptions, workflow: string) {
  const run = await fetchRun(options, workflow);
  const url = String(run?.html_url);
  // The run can be missing at first, because it starts at the same time.
  if (run?.status !== "completed") return { state: "pending", url };
  if (run.conclusion === "success") return { state: "success", url };
  if (run.conclusion === "cancelled") {
    // A newer push replaces only a run that still waits, which has no jobs, and
    // never the run of a "Publish" commit, which has its own concurrency group.
    const commit = isRecord(run.head_commit) ? run.head_commit : {};
    const isPublish = String(commit.message).startsWith("Publish (#");
    const jobs = await fetchGitHubJSON(
      options,
      `actions/runs/${Number(run.id)}/jobs`,
    );
    if (!isPublish && isRecord(jobs) && jobs.total_count === 0) {
      return { state: "replaced", url };
    }
  }
  return { state: "failure", url };
}

/**
 * Returns false when a newer push replaced the tests. Throws when they fail.
 */
async function waitForTests(options: WaitForTestsOptions) {
  let failedPolls = 0;
  while (true) {
    let results: Awaited<ReturnType<typeof fetchTestResult>>[] = [];
    try {
      results = await Promise.all(
        TEST_WORKFLOWS.map((workflow) => fetchTestResult(options, workflow)),
      );
      failedPolls = 0;
    } catch (error) {
      failedPolls++;
      if (failedPolls === MAX_FAILED_POLLS) throw error;
      console.error(error);
    }
    if (results.some(({ state }) => state === "replaced")) return false;
    const failure = results.find(({ state }) => state === "failure");
    if (failure) {
      throw new Error(
        `The tests of ${options.commit} did not pass, so nothing was published: ${failure.url}. Start the failed jobs of that run again. When they pass, start this job again, but not when a newer "Publish" is out already, because npm would then offer the older versions as the latest ones.`,
      );
    }
    const passed = results.filter(({ state }) => state === "success");
    if (passed.length === TEST_WORKFLOWS.length) return true;
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL));
  }
}

function hasChangesets(directory: string) {
  // The release action ignores the same files. If this is wrong, the release
  // fails, because it publishes only after this command waited for the tests.
  const ignoredFiles = /^(?:\..*|(?:README|AGENTS|CLAUDE|GEMINI)\.md)$/i;
  return readdirSync(directory).some((file) => {
    return file.endsWith(".md") && !ignoredFiles.test(file);
  });
}

async function hasNewerPush({ commit, ...options }: WaitForTestsOptions) {
  try {
    const newest = await fetchGitHubJSON(options, "commits/main");
    return isRecord(newest) && newest.sha !== commit;
  } catch (error) {
    // Without an answer, the release updates its pull request.
    console.error(error);
    return false;
  }
}

/**
 * Returns what the release does: "version" updates its pull request, "publish"
 * publishes each version that npm does not have, and "skip" does nothing.
 */
async function getRelease({ changesets, ...options }: GetReleaseOptions) {
  if (!hasChangesets(changesets)) {
    console.log(`Waiting for the tests of ${options.commit}.`);
    if (await waitForTests(options)) return "publish";
    console.log("A newer push replaced the tests before they started.");
    return "skip";
  }
  // The releases of close pushes can end in another order, so an older one
  // could remove the newest changesets from the pull request.
  if (await hasNewerPush(options)) {
    console.log("The release of a newer push updates the pull request.");
    return "skip";
  }
  console.log("There are changesets, so this publishes no packages.");
  return "version";
}

/** Writes what the release does. */
export async function runReleaseTests({
  output,
  ...options
}: RunReleaseTestsOptions) {
  appendFileSync(output, `release=${await getRelease(options)}\n`);
}
