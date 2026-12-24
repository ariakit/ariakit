import { fetchGitHubJSON, isRecord } from "./ci.ts";
import type { GitHubOptions } from "./ci.ts";

const PAGE_SIZE = 100;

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

async function fetchDeployedCommit(options: GitHubOptions) {
  for (let page = 1; ; page++) {
    const deployments = await fetchRecords(
      options,
      `deployments?environment=Production&per_page=${PAGE_SIZE}&page=${page}`,
    );
    for (const deployment of deployments) {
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
      const succeeded = statuses.some((status) => {
        return status.state === "success" && !isFromVercel(status);
      });
      if (succeeded) return sha;
    }
    if (deployments.length < PAGE_SIZE) return;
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
