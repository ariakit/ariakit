import { appendFileSync } from "node:fs";
import { fetchGitHubJSON, isRecord } from "./ci.ts";
import type { GitHubOptions } from "./ci.ts";

interface IsOutdatedOptions extends GitHubOptions {
  /** The commit to release. */
  commit: string;
  /** What the release does: "version" or "publish". */
  release: string;
}

export interface RunReleaseOrderOptions extends IsOutdatedOptions {
  /** The file for the outputs of the step. */
  output: string;
}

/** The title of the pull request starts the message of its commit. */
export function isPublishCommit(commit: unknown) {
  return isRecord(commit) && String(commit.message).startsWith("Publish (#");
}

/**
 * Returns whether the release of a newer commit does the work. After it, this
 * one would remove the newest changesets from the pull request, or npm would
 * offer older versions as the latest ones.
 */
async function isOutdated({ commit, release, ...options }: IsOutdatedOptions) {
  const path = `compare/${commit}...main`;
  const response = await fetchGitHubJSON(options, path);
  if (!isRecord(response) || !Array.isArray(response.commits)) {
    throw new Error(`GitHub API did not return the commits: ${path}`);
  }
  const { commits, total_commits: total } = response;
  if (release === "version") return commits.length > 0;
  if (commits.some((item) => isRecord(item) && isPublishCommit(item.commit))) {
    return true;
  }
  // GitHub returns only the newest ones of more than 250 commits.
  if (commits.length === total) return false;
  throw new Error(
    `main has ${String(total)} newer commits, and GitHub shows only ${commits.length} of them. One of the others can be a newer "Publish", so nothing was published. The next "Publish" publishes the current versions.`,
  );
}

/** Writes whether the release of a newer commit replaces this one. */
export async function runReleaseOrder({
  output,
  ...options
}: RunReleaseOrderOptions) {
  const outdated = await isOutdated(options);
  if (outdated) {
    console.log("The release of a newer commit does the work of this one.");
  }
  appendFileSync(output, `outdated=${outdated}\n`);
}
