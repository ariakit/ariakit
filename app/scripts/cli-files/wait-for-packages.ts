/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { setTimeout } from "node:timers/promises";
import { z } from "zod";

export interface ReleasedPackage {
  name: string;
  version: string;
}

export interface WaitForPackagesOptions {
  /** The address of npm, without a slash at the end. */
  registry: string;
  /** In milliseconds. */
  timeout: number;
  /** The time between two questions for a package, in milliseconds. */
  interval: number;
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
  { registry, timeout, interval }: WaitForPackagesOptions,
) {
  const signal = AbortSignal.timeout(timeout);
  const problems = new Map<string, string>();
  const waitForPackage = async (item: ReleasedPackage) => {
    const id = `${item.name}@${item.version}`;
    while (true) {
      try {
        await checkPackage(item, registry, signal);
        problems.delete(id);
        return;
      } catch (error) {
        // Any failure means "not yet", because npm can have a problem for a
        // moment. The timeout is no answer of npm.
        if (!signal.aborted) problems.set(id, String(error));
      }
      await setTimeout(interval, undefined, { signal });
    }
  };
  try {
    await Promise.all(packages.map(waitForPackage));
  } catch (cause) {
    if (!signal.aborted) throw cause;
    const lines = Array.from(
      problems,
      ([id, problem]) => `- ${id}: ${problem}`,
    );
    throw new Error(
      `npm still does not have all packages:\n${lines.join("\n")}`,
      { cause },
    );
  }
}
