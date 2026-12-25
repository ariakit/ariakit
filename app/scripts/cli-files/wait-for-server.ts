/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { namesAnswerSchema } from "ariakit/protocol";
import type { VersionList } from "ariakit/protocol";
import type { RetryOptions } from "./retry.ts";
import { retry } from "./retry.ts";

export interface WaitForServerOptions extends RetryOptions {
  /** The address of the site, without a slash at the end. */
  site: string;
}

/**
 * Waits until the live server has this version as its newest one. Its answer
 * can be 5 minutes old.
 */
export async function waitForServer(
  { id, commit }: VersionList["versions"][number],
  { site, ...options }: WaitForServerOptions,
) {
  const url = `${site}/api/cli/v1/names`;
  await retry(async (signal) => {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error(`${response.status} for ${url}`);
    const answer = namesAnswerSchema.parse(await response.json());
    if (answer.version === id && answer.commit === commit) return;
    throw new Error(
      `${site} has version ${answer.version} of commit ${answer.commit}, and not ${id} of ${commit}`,
    );
  }, options);
}
