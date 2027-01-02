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
