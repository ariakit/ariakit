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
import {
  getTransferSizes,
  skipWithoutCache,
} from "./app-prefetch.e2e-helper.ts";

const path = "/react/components/button/";

test.beforeEach(({ page }) => skipWithoutCache(page, path));

test("tap on a link reuses the page that loaded as the link came into view", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/callout/");
  const link = page
    .getByRole("contentinfo")
    .getByRole("link", { name: "Components", exact: true });
  await expect(link).not.toBeInViewport();
  expect(await getTransferSizes(page, path)).toEqual([]);
  await link.scrollIntoViewIfNeeded();
  // The page gets the time of the test.
  await expect
    .poll(() => getTransferSizes(page, path), { timeout: 0 })
    .toEqual([expect.any(Number)]);
  await link.tap();
  await expect(
    page.getByRole("heading", { name: "Button", level: 1 }),
  ).toBeVisible({ timeout: 0 });
  await expect
    .poll(() => getTransferSizes(page, path))
    .toEqual([expect.any(Number), 0]);
});

test("a link of the page before fetches nothing after a navigation", async ({
  page,
}) => {
  await page.clock.install();
  await gotoAndSettle(page, "/react/recipes/callout/");
  let count = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname !== path) return;
    count += 1;
  });
  // The time stands still, so the delay of the link can't end before the next
  // page shows.
  await page.clock.pauseAt(Date.now() + 60_000);
  const footer = page.getByRole("contentinfo");
  const link = footer.getByRole("link", { name: "Components", exact: true });
  await link.scrollIntoViewIfNeeded();
  await expect(link).toBeInViewport();
  await footer.getByRole("link", { name: "Recipes", exact: true }).tap();
  await expect(link).not.toBeInViewport({ timeout: 0 });
  await page.clock.runFor(1_000);
  await page.waitForTimeout(300);
  expect(count).toBe(0);
});
