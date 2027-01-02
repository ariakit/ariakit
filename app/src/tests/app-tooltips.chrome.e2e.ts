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
import { withoutPlus } from "#app/test-utils/plus.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import { SHOW_TIMEOUT } from "#app/test-utils/tooltip.ts";
import { getRecipes, getTileLinks } from "./component-recipes.e2e-helper.ts";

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

test("shows the full title of a preview card only while it is cut off", async ({
  page,
}) => {
  // TruncatedText needs Ariakit Plus.
  test.skip(...withoutPlus);
  const name = "Filtered List with Count Badges";
  await page.setViewportSize({ width: 360, height: 800 });
  await gotoAndSettle(page, "/react/recipes/tabs/");
  const title = page
    .getByRole("heading", { name })
    .getByRole("link", { name, exact: true });
  const tooltip = page.getByRole("tooltip", { name, exact: true });
  await title.scrollIntoViewIfNeeded();
  await hoverUntilTooltip(page, title, tooltip);
  // The tooltip takes the place of the one that browsers show.
  await expect(title).not.toHaveAttribute("title");

  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(tooltip).toBeHidden();
  await page.mouse.move(0, 0);
  await title.hover();
  // The tooltip would show after this time.
  await page.waitForTimeout(SHOW_TIMEOUT * 2);
  await expect(tooltip).toBeHidden();
});

test("shows the full title of a recipe tile only while it is cut off", async ({
  page,
}) => {
  // TruncatedText needs Ariakit Plus.
  test.skip(...withoutPlus);
  const name = "Icon-Only Segmented Control with Tooltips";
  await page.setViewportSize({ width: 360, height: 800 });
  await gotoAndSettle(page, "/react/components/tooltip/");
  const links = getTileLinks(await getRecipes(page));
  await hoverUntilTooltip(
    page,
    links.filter({ hasText: name }),
    page.getByRole("tooltip", { name, exact: true }),
  );

  const shortTitle = links.filter({ hasText: "Keyboard Shortcuts" });
  await shortTitle.hover();
  // The tooltip would show after this time.
  await page.waitForTimeout(SHOW_TIMEOUT * 2);
  await expect(page.getByRole("tooltip")).toHaveCount(0);
});
