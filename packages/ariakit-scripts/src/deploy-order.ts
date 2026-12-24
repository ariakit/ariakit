import { fetchGitHubJSON, isRecord } from "./ci.ts";
import type { GitHubOptions } from "./ci.ts";

const PAGE_SIZE = 100;

// GitHub cancels a workflow run after 35 days, also when it waits.
const LONGEST_RUN = 35 * 24 * 60 * 60 * 1000;

export interface AssertDeployOrderOptions extends GitHubOptions {
  /** The commit to deploy. */
  commit: string;
}

async function fetchRecords(options: GitHubOptions, path: string) {
  const json = await fetchGitHubJSON(options, path);
  if (!Array.isArray(json)) {
    throw new Error(`GitHub API did not return a list: ${path}`);
  }
  return json.filter(isRecord);
}

/**
 * Vercel reports the legacy website as the same environment. When we already
 * have a deployment for the commit, it adds its status to that one.
 */
function isFromVercel({ creator }: Record<string, unknown>) {
  return isRecord(creator) && creator.login === "vercel[bot]";
}

function getTime({ created_at: date }: Record<string, unknown>) {
  const time = typeof date === "string" ? Date.parse(date) : Number.NaN;
  if (Number.isNaN(time)) throw new Error("GitHub API returned no valid date");
  return time;
}

/**
 * The commit of the deployment that succeeded last. The list starts with the
 * newest deployment, but an older one can get its approval later.
 */
async function fetchDeployedCommit(options: GitHubOptions) {
  let last: { sha: string; time: number } | undefined;
  for (let page = 1; ; page++) {
    const deployments = await fetchRecords(
      options,
      `deployments?environment=Production&per_page=${PAGE_SIZE}&page=${page}`,
    );
    for (const deployment of deployments) {
      if (last && getTime(deployment) + LONGEST_RUN < last.time) {
        return last.sha;
      }
      if (isFromVercel(deployment)) continue;
      const { id, sha } = deployment;
      if (typeof id !== "number" || typeof sha !== "string") {
        throw new Error("GitHub API returned a deployment without a commit");
      }
      // A deployment also exists for a run that failed, waits, or is this one.
      const statuses = await fetchRecords(
        options,
        `deployments/${id}/statuses?per_page=${PAGE_SIZE}`,
      );
      const success = statuses.find((status) => {
        return status.state === "success" && !isFromVercel(status);
      });
      if (!success) continue;
      const time = getTime(success);
      if (last && last.time > time) continue;
      last = { sha, time };
    }
    if (deployments.length < PAGE_SIZE) return last?.sha;
  }
}

/**
 * Throws when production already has a newer commit. A release can wait for its
 * approval while a newer commit goes out.
 */
export async function assertDeployOrder({
  commit,
  ...options
}: AssertDeployOrderOptions) {
  const deployed = await fetchDeployedCommit(options);
  if (!deployed) return;
  const comparison = await fetchGitHubJSON(
    options,
    `compare/${deployed}...${commit}`,
  );
  if (isRecord(comparison)) {
    if (comparison.status === "ahead") return;
    if (comparison.status === "identical") return;
  }
  throw new Error(
    `Production has ${deployed}, and ${commit} is not newer. Nothing was deployed.`,
  );
}
