import { appendFileSync, readFileSync } from "node:fs";
import { runCIGate, runCIPlan } from "./ci.ts";
import { assertDeployOrder } from "./deploy-order.ts";
import { runPerfBaselineCommit } from "./perf-baseline.ts";
import { assertPreviewResources } from "./preview-resources.ts";
import { hasNewBeta, publishBeta } from "./publish-beta.ts";

const betaOptions = {
  dir: "packages/ariakit",
  registry: "https://registry.npmjs.org",
};

function getEnvironmentVariable(name: string) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }
  return value;
}

async function runCICommand(command: string | undefined) {
  if (command === "plan") {
    runCIPlan({
      base: getEnvironmentVariable("BASE_SHA"),
      head: getEnvironmentVariable("HEAD_SHA"),
      baseRef: getEnvironmentVariable("BASE_REF"),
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

  if (command === "deploy-order") {
    await assertDeployOrder({
      commit: getEnvironmentVariable("GITHUB_SHA"),
      repository: getEnvironmentVariable("GITHUB_REPOSITORY"),
      token: getEnvironmentVariable("GITHUB_TOKEN"),
    });
    return;
  }

  if (command === "find-beta") {
    const isNew = await hasNewBeta(betaOptions);
    appendFileSync(getEnvironmentVariable("GITHUB_OUTPUT"), `new=${isNew}\n`);
    console.log(isNew ? "npm does not have this beta" : "No new beta");
    return;
  }

  if (command === "publish-beta") {
    const isPublished = await publishBeta(betaOptions);
    console.log(isPublished ? "Published the beta" : "npm has it already");
    return;
  }

  if (command === "preview-resources") {
    const path = getEnvironmentVariable("WORKER_CONFIG");
    assertPreviewResources(JSON.parse(readFileSync(path, "utf8")), {
      database: getEnvironmentVariable("STAGING_DATABASE_ID"),
      bucket: process.env.STAGING_BUCKET,
    });
    return;
  }

  throw new Error(`Unknown CI command: ${command ?? ""}`);
}

await runCICommand(process.argv[2]);
