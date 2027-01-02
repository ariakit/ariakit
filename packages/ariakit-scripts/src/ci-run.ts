import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { fetchCILabels, runCIGate, runCIPlan } from "./ci.ts";
import { assertDeployOrder } from "./deploy-order.ts";
import { runPerfBaselineCommit } from "./perf-baseline.ts";
import {
  filterChromePerfTestList,
  validateChromePerfManifests,
} from "./perf-matrix.ts";
import type { ChromePerfManifest, ChromePerfMatrixJob } from "./perf-matrix.ts";
import {
  checkPlusChange,
  fetchPlusFiles,
  mergePlusChange,
  openAccess,
  PlusCheckError,
} from "./plus-ci.ts";
import { runWithLogFilter } from "./plus-log.ts";
import { assertPreviewResources } from "./preview-resources.ts";
import { runReleaseOrder } from "./release-order.ts";
import { runReleaseTests } from "./release-tests.ts";
import { getEnvironmentVariable } from "./utils.ts";

/** The key of a run. Only a pull request from a fork has none. */
function readPlusKey() {
  const key = process.env.PLUS_KEY;
  if (key) return key;
  if (process.env.IS_FORK === "true") return;
  throw new PlusCheckError(
    "This run has no key for the private repository of the Plus examples",
  );
}

/** Links the private change next to the checks of the pull request. */
async function linkPlusChange(description: string, url: string) {
  const repository = getEnvironmentVariable("GITHUB_REPOSITORY");
  const commit = getEnvironmentVariable("HEAD_SHA");
  const response = await fetch(
    `https://api.github.com/repos/${repository}/statuses/${commit}`,
    {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${getEnvironmentVariable("GITHUB_TOKEN")}`,
        "X-GitHub-Api-Version": "2022-11-28",
      },
      body: JSON.stringify({
        state: "success",
        context: "Plus examples (private change)",
        description,
        target_url: url,
      }),
    },
  );
  if (response.ok) return;
  throw new Error(`Could not link the private change (${response.status})`);
}

/** Returns whether it ran the command. */
async function runPlusCommand(command: string | undefined, args: string[]) {
  const root = process.cwd();

  if (command === "plus-log") {
    process.exitCode = await runWithLogFilter(root, args);
    return true;
  }

  if (command === "plus-files") {
    const key = readPlusKey();
    if (!key) {
      console.log("A fork has no key, so this runs without the Plus examples.");
      return true;
    }
    using access = openAccess(key);
    fetchPlusFiles(root, access);
    // From here on, a tool that does not find the files fails.
    const environment = getEnvironmentVariable("GITHUB_ENV");
    appendFileSync(environment, "ARIAKIT_PLUS=required\n");
    return true;
  }

  if (command === "plus-change") {
    const key = readPlusKey();
    using access = key ? openAccess(key) : null;
    const change = checkPlusChange(root, "HEAD", access);
    if (!change) {
      console.log("This changes no Plus example.");
      return true;
    }
    await linkPlusChange(change.description, change.url);
    console.log(`${change.description}: ${change.url}`);
    return true;
  }

  if (command === "plus-merge") {
    using access = openAccess(getEnvironmentVariable("PLUS_KEY"));
    const { commit, isMoved, deletedBranches } = mergePlusChange(root, access);
    console.log(
      isMoved
        ? `The private main is at ${commit} now.`
        : `The private main has ${commit} already.`,
    );
    console.log(`Deleted merged branches: ${deletedBranches}`);
    return true;
  }

  return false;
}

async function runCICommand(command: string | undefined, args: string[]) {
  if (await runPlusCommand(command, args)) return;

  if (command === "plan") {
    const labels = await fetchCILabels({
      pullRequest: getEnvironmentVariable("PULL_REQUEST"),
      repository: getEnvironmentVariable("GITHUB_REPOSITORY"),
      token: getEnvironmentVariable("GITHUB_TOKEN"),
    });
    runCIPlan({
      base: getEnvironmentVariable("BASE_SHA"),
      head: getEnvironmentVariable("HEAD_SHA"),
      baseRef: getEnvironmentVariable("BASE_REF"),
      labels,
      isFork: process.env.IS_FORK === "true",
      output: getEnvironmentVariable("GITHUB_OUTPUT"),
    });
    return;
  }

  if (command === "gate") {
    await runCIGate({
      plan: process.env.CI_PLAN,
      results: getEnvironmentVariable("CI_RESULTS"),
      repository: getEnvironmentVariable("GITHUB_REPOSITORY"),
      runId: getEnvironmentVariable("GITHUB_RUN_ID"),
      token: getEnvironmentVariable("GITHUB_TOKEN"),
    });
    return;
  }

  if (command === "perf-baseline") {
    runPerfBaselineCommit({
      merge: getEnvironmentVariable("GITHUB_SHA"),
      head: getEnvironmentVariable("HEAD_SHA"),
      output: getEnvironmentVariable("GITHUB_OUTPUT"),
    });
    return;
  }

  if (command === "perf-filter-tests") {
    const [testListPath, confirmationFilesPath, outputPath] = args;
    if (!testListPath || !confirmationFilesPath || !outputPath) {
      throw new Error(
        "Usage: ci-run.ts perf-filter-tests <test-list> <confirmation-files> <output>",
      );
    }
    const testList = readFileSync(testListPath, "utf-8");
    const confirmationFiles = readFileSync(confirmationFilesPath, "utf-8")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    const filtered = filterChromePerfTestList(testList, confirmationFiles);
    writeFileSync(outputPath, filtered ? `${filtered}\n` : "");
    return;
  }

  if (command === "perf-validate-manifests") {
    const expectedJobs = JSON.parse(
      process.env.PERF_CHROME_MATRIX ?? "[]",
    ) as ChromePerfMatrixJob[];
    const manifests = args.map((file) => ({
      file,
      data: JSON.parse(readFileSync(file, "utf-8")) as ChromePerfManifest,
    }));
    const issues = validateChromePerfManifests(expectedJobs, manifests);
    if (issues.length > 0) {
      console.log(issues.join("; "));
    }
    return;
  }

  if (command === "release-tests") {
    await runReleaseTests({
      changesets: ".changeset",
      commit: getEnvironmentVariable("GITHUB_SHA"),
      output: getEnvironmentVariable("GITHUB_OUTPUT"),
      repository: getEnvironmentVariable("GITHUB_REPOSITORY"),
      token: getEnvironmentVariable("GITHUB_TOKEN"),
    });
    return;
  }

  if (command === "release-order") {
    await runReleaseOrder({
      commit: getEnvironmentVariable("GITHUB_SHA"),
      output: getEnvironmentVariable("GITHUB_OUTPUT"),
      release: getEnvironmentVariable("RELEASE"),
      repository: getEnvironmentVariable("GITHUB_REPOSITORY"),
      token: getEnvironmentVariable("GITHUB_TOKEN"),
    });
    return;
  }

  if (command === "deploy-order") {
    await assertDeployOrder({
      commit: getEnvironmentVariable("GITHUB_SHA"),
      repository: getEnvironmentVariable("GITHUB_REPOSITORY"),
      token: getEnvironmentVariable("GITHUB_TOKEN"),
    });
    return;
  }

  if (command === "preview-resources") {
    const path = getEnvironmentVariable("WORKER_CONFIG");
    assertPreviewResources(JSON.parse(readFileSync(path, "utf8")), {
      database: getEnvironmentVariable("STAGING_DATABASE_ID"),
      bucket: getEnvironmentVariable("STAGING_BUCKET"),
    });
    return;
  }

  throw new Error(`Unknown CI command: ${command ?? ""}`);
}

const [command, ...args] = process.argv.slice(2);
try {
  // `pnpm` and `node` pass on the "--" before the command.
  await runCICommand(command, args[0] === "--" ? args.slice(1) : args);
} catch (error) {
  if (!(error instanceof PlusCheckError)) throw error;
  // GitHub shows the message on the page of the run, and reads one line.
  console.error(`::error::${error.message.replaceAll("\n", "%0A")}`);
  process.exitCode = 1;
}
