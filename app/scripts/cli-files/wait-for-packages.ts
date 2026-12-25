/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { z } from "zod";
import type { RetryOptions } from "./retry.ts";
import { retry } from "./retry.ts";

export interface ReleasedPackage {
  name: string;
  version: string;
}

export interface WaitForPackagesOptions extends RetryOptions {
  /** The address of npm, without a slash at the end. */
  registry: string;
}

const packageSchema = z.object({
  versions: z.record(
    z.string(),
    z.object({ dist: z.object({ tarball: z.url() }) }),
  ),
});

// npm keeps an answer for 5 minutes, one for each value of this header. With
// the value of pnpm, an install after this gets the same answer.
const accept =
  "application/vnd.npm.install-v1+json; q=1.0, application/json; q=0.8, */*";

/** Fails when nobody can install the package yet. */
async function checkPackage(
  { name, version }: ReleasedPackage,
  registry: string,
  signal: AbortSignal,
) {
  const request = async (url: string, init?: RequestInit) => {
    const response = await fetch(url, { ...init, signal });
    if (response.ok) return response;
    throw new Error(`${response.status} for ${url}`);
  };
  const url = `${registry}/${name.replaceAll("/", "%2F")}`;
  const response = await request(url, { headers: { accept } });
  const { versions } = packageSchema.parse(await response.json());
  const release = Object.hasOwn(versions, version) && versions[version];
  if (!release) throw new Error("No such version");
  // The archive can come later than its entry.
  await request(release.dist.tarball, { method: "HEAD" });
}

/**
 * Waits until each package can be installed. npm needs some minutes after a
 * publish that succeeded.
 */
export async function waitForPackages(
  packages: ReleasedPackage[],
  { registry, ...options }: WaitForPackagesOptions,
) {
  const problems: string[] = [];
  const waitForPackage = async (item: ReleasedPackage) => {
    try {
      // Any failure means "not yet", because npm can have a problem for a
      // moment.
      await retry((signal) => checkPackage(item, registry, signal), options);
    } catch (error) {
      problems.push(`- ${item.name}@${item.version}: ${String(error)}`);
    }
  };
  await Promise.all(packages.map(waitForPackage));
  if (!problems.length) return;
  throw new Error(
    `npm still does not have all packages:\n${problems.join("\n")}`,
  );
}
