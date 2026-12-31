/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import { SHOW_TIMEOUT } from "#app/test-utils/tooltip.ts";

const recipePath = "/react/recipes/tooltip/";

/**
 * Hovers an anchor until its tooltip shows. A hidden tooltip isn't in the DOM,
 * so the shown tooltip is what proves that the island hydrated. A hover that
 * arrives before React hydrates the island shows nothing, so it repeats.
 */
async function hoverUntilTooltip(
  page: Page,
  anchor: Locator,
  tooltip: Locator,
) {
  await expect(async () => {
    await page.mouse.move(0, 0);
    await anchor.hover();
    // Each attempt waits past the show timeout of the first tooltip.
    await expect(tooltip).toBeVisible({ timeout: SHOW_TIMEOUT * 2 });
  }).toPass();
}

test("names the preview card buttons with tooltips", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoAndSettle(page, recipePath);
  const open = page
    .getByRole("link", { name: "Open preview in a new tab", exact: true })
    .first();
  await open.scrollIntoViewIfNeeded();
  await hoverUntilTooltip(
    page,
    open,
    page.getByRole("tooltip", {
      name: "Open preview in a new tab",
      exact: true,
    }),
  );
  await page
    .getByRole("button", { name: "Reload preview", exact: true })
    .first()
    .hover();
  await expect(
    page.getByRole("tooltip", { name: "Reload preview", exact: true }),
  ).toBeVisible();
});
