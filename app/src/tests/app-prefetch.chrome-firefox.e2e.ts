/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";

// Safari isn't here because Playwright runs it without an HTTP cache. The
// recipes here have no photos, because `routePhotos` turns the cache off too.

test("click on a link reuses the page that hover fetched", async ({ page }) => {
  await gotoAndSettle(page, "/react/recipes/callout/");
  const path = "/react/recipes/copy-button/";
  // Only a built site has the headers of `public/_headers`. The development
  // server sends no cache header at all.
  const headers = (await page.request.head(path)).headers();
  test.skip(!headers["cache-control"], "The development server has no cache");

  // The bytes that each request for the page took from the network. A request
  // that the cache answers takes none.
  const getTransferSizes = () =>
    page.evaluate((path) => {
      return performance.getEntriesByType("resource").flatMap((entry) => {
        if (!(entry instanceof PerformanceResourceTiming)) return [];
        if (new URL(entry.name).pathname !== path) return [];
        return [entry.transferSize];
      });
    }, path);

  const link = page
    .getByRole("navigation", { name: "Site" })
    .getByRole("link", { name: /^Copy Button/ });
  await link.hover();
  // The hover fetches a whole page, so it gets the time of the test.
  await expect
    .poll(getTransferSizes, { timeout: 0 })
    .toEqual([expect.any(Number)]);
  await link.click();
  await expect(
    page.getByRole("heading", { name: "Copy Button", level: 1 }),
  ).toBeVisible({ timeout: 0 });
  await expect.poll(getTransferSizes).toEqual([expect.any(Number), 0]);
});
