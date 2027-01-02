/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Page } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";

/**
 * Skips the test on the development server, which sends no cache header. Only a
 * built site has the headers of `public/_headers`.
 */
export async function skipWithoutCache(page: Page, path: string) {
  const headers = (await page.request.head(path)).headers();
  test.skip(!headers["cache-control"], "The development server has no cache");
}

/**
 * Returns the bytes that each request for a page took from the network. A
 * request that the cache answers takes none.
 */
export function getTransferSizes(page: Page, path: string) {
  return page.evaluate((path) => {
    return performance.getEntriesByType("resource").flatMap((entry) => {
      if (!(entry instanceof PerformanceResourceTiming)) return [];
      if (new URL(entry.name).pathname !== path) return [];
      return [entry.transferSize];
    });
  }, path);
}

/**
 * Counts the requests for a page from now on. A request counts as it starts,
 * but it has no timing entry until its response ends. A fake clock hides the
 * timing entries too.
 */
export function countRequests(page: Page, path: string) {
  let count = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname !== path) return;
    count += 1;
  });
  return () => count;
}
