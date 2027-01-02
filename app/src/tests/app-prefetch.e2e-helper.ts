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
