import { fetchGitHubJSON, isRecord } from "./ci.ts";
import type { GitHubOptions } from "./ci.ts";

const PAGE_SIZE = 100;

// From this step of deploy.yml on, a deploy that fails has changed production.
export const FIRST_CHANGE = "Apply database migrations";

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

function getTime(date: unknown) {
  const time = typeof date === "string" ? Date.parse(date) : Number.NaN;
  if (Number.isNaN(time)) throw new Error("GitHub API returned no valid date");
  return time;
}

/**
 * When the job of a deployment began to change production. Returns nothing when
 * it did not.
 */
async function fetchChangeDate(
  options: GitHubOptions,
  { log_url: url }: Record<string, unknown>,
) {
  const id = typeof url === "string" && url.match(/\/job\/(\d+)$/)?.[1];
  if (!id) throw new Error("GitHub API returned a deployment without a job");
  const job = await fetchGitHubJSON(options, `actions/jobs/${id}`);
  if (!isRecord(job) || !Array.isArray(job.steps)) {
    throw new Error(`GitHub API returned no steps for the job ${id}`);
  }
  const step = job.steps.filter(isRecord).find((step) => {
    return step.name === FIRST_CHANGE;
  });
  // GitHub gives a skipped step a start too. A step has no conclusion when its
  // job lost the machine, but it can have applied some of the migrations.
  if (step?.conclusion === "skipped") return;
  return step?.started_at;
}

/**
 * The commit of the last deployment that changed production. The list starts
 * with the newest deployment, but an older one can get its approval later.
 */
async function fetchDeployedCommit(options: GitHubOptions) {
  let last: { sha: string; time: number } | undefined;
  for (let page = 1; ; page++) {
    const deployments = await fetchRecords(
      options,
      `deployments?environment=Production&per_page=${PAGE_SIZE}&page=${page}`,
    );
    for (const deployment of deployments) {
      if (last && getTime(deployment.created_at) + LONGEST_RUN < last.time) {
        return last.sha;
      }
      if (isFromVercel(deployment)) continue;
      const { id, sha } = deployment;
      if (typeof id !== "number" || typeof sha !== "string") {
        throw new Error("GitHub API returned a deployment without a commit");
      }
      // A deployment also exists for a run that failed, waits, or is this one.
      // It has no success of ours when Vercel added one while our job ran.
      const records = await fetchRecords(
        options,
        `deployments/${id}/statuses?per_page=${PAGE_SIZE}`,
      );
      const statuses = records.filter((status) => !isFromVercel(status));
      const success = statuses.find(({ state }) => state === "success");
      const status = success ?? statuses[0];
      if (!status) continue;
      const date = success
        ? success.created_at
        : await fetchChangeDate(options, status);
      if (date == null) continue;
      const time = getTime(date);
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
    `A deploy of ${deployed} already changed production, and ${commit} is not newer. Nothing was deployed.`,
  );
}
