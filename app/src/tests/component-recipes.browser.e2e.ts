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
import { withoutPlus } from "#app/test-utils/plus.ts";
import { flushFrames, gotoAndSettle } from "#app/test-utils/preview.ts";
import {
  getPromptButton,
  getRecipes,
  getTileLinks,
  openPopover,
} from "./component-recipes.e2e-helper.ts";
import { routeAccess } from "./preview-card-panel.e2e-helper.ts";

// The popover shows the command in Code Block.
test.skip(...withoutPlus);

test.beforeEach(({ page }) => routeAccess(page, "plus"));

test("the button opens and closes the popover", async ({ page }) => {
  await gotoAndSettle(page, "/react/components/dialog/");
  const recipes = await getRecipes(page);
  const button = getPromptButton(recipes);
  const popover = await openPopover(recipes);
  // Not all browsers let the test copy.
  await expect(
    popover.getByRole("button", { name: /Copied|Couldn't copy/ }),
  ).toBeVisible();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(popover).toHaveCount(0);
  await expect(button).toBeFocused();

  await openPopover(recipes);
  await button.click();
  await expect(popover).toHaveCount(0);

  await openPopover(recipes);
  await page.getByRole("heading", { level: 1 }).click();
  await expect(popover).toHaveCount(0);
});

// An example with a popup opens it once its page starts, with a click and a
// focus of its own. The popover also listens to the pages in the tiles.
test("the popover stays open while the examples open their popups", async ({
  page,
}) => {
  // Several tiles show in this window.
  await page.setViewportSize({ width: 1440, height: 1000 });
  const { promise: released, resolve: release } = Promise.withResolvers<void>();
  await page.route("**/*", async (route) => {
    const request = route.request();
    if (request.resourceType() !== "script") return route.fallback();
    if (request.frame() === page.mainFrame()) return route.fallback();
    await released;
    return route.fallback();
  });
  // The page only finishes loading with the pages in the tiles.
  await page.goto("/react/components/dialog/", {
    waitUntil: "domcontentloaded",
  });
  const recipes = await getRecipes(page);
  const previews = recipes.locator("iframe");
  await expect(previews).toHaveCount(4);
  for (const preview of await previews.all()) {
    const button = preview.contentFrame().getByRole("button").first();
    await button.waitFor({ state: "attached" });
  }
  const popover = await openPopover(recipes);
  release();
  // A preview shows once its popup is open.
  for (const preview of await previews.all()) {
    await expect(preview).toHaveCSS("opacity", "1", { timeout: 15_000 });
  }
  // The popover would close after the focus moves, which no state reports.
  await flushFrames(page);
  await expect(popover).toBeVisible();
});

test("the keyboard goes from tile to tile, past the previews", async ({
  browserName,
  page,
}) => {
  await gotoAndSettle(page, "/react/components/radio/");
  const recipes = await getRecipes(page);
  const links = getTileLinks(recipes);
  await expect(recipes.locator("iframe").first()).toHaveCSS("opacity", "1", {
    timeout: 15_000,
  });
  await links.first().focus();
  // Safari only goes to links with Option.
  const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
  await page.keyboard.press(tab);
  await expect(links.nth(1)).toBeFocused();
  await page.keyboard.press(tab);
  await expect(links.nth(2)).toBeFocused();
});
