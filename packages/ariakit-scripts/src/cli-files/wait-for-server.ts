import { namesAnswerSchema } from "ariakit/protocol";
import type { VersionList } from "ariakit/protocol";
import type { RetryOptions } from "./retry.ts";
import { retry } from "./retry.ts";

export interface WaitForServerOptions extends RetryOptions {
  /** The address of the site, without a slash at the end. */
  site: string;
}

type ListedVersion = VersionList["versions"][number];

/**
 * Waits until the live server has the listed version as its newest one, or the
 * latest one, when that one took over. Returns the version that it has. Its
 * answer can be 5 minutes old, so the list is read again for each try.
 */
export async function waitForServer(
  readVersions: () => Promise<{ listed: ListedVersion; latest: ListedVersion }>,
  { site, ...options }: WaitForServerOptions,
) {
  const url = `${site}/api/cli/v1/names`;
  return retry(async (signal) => {
    const { listed, latest } = await readVersions();
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error(`${response.status} for ${url}`);
    const answer = namesAnswerSchema.parse(await response.json());
    for (const version of [listed, latest]) {
      if (answer.version !== version.id) continue;
      if (answer.commit !== version.commit) continue;
      return version;
    }
    const expected = [
      `${listed.id} of ${listed.commit}`,
      ...(latest.id === listed.id ? [] : [`${latest.id} of ${latest.commit}`]),
    ].join(" or ");
    throw new Error(
      `${site} has version ${answer.version} of commit ${answer.commit}, and not ${expected}`,
    );
  }, options);
}
