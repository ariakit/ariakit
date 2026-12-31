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
import { flushFrames, gotoAndSettle } from "#app/test-utils/preview.ts";

// Headless Chrome hides scrollbars, and on a Mac, it shows them over the page.
// A scrollbar that takes room makes the shell narrower than the window.
test.use({
  launchOptions: {
    ignoreDefaultArgs: ["--hide-scrollbars"],
    args: ["--disable-features=OverlayScrollbar"],
  },
});

// https://github.com/ariakit/ariakit/pull/9294#discussion_r5107981039
test("the menu locks the page and closes by the width of the page, and not of the window", async ({
  page,
}) => {
  // The bar with the menu shows while the page is narrower than 896px.
  const narrow = { width: 900, height: 700 };
  await page.setViewportSize(narrow);
  await gotoAndSettle(page, "/react/recipes/tooltip/");
  const root = page.locator("html");
  await expect(root).toHaveJSProperty("clientWidth", 885);
  const button = page.getByRole("button", { name: "Menu, Tooltip" });
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(button).toBeVisible();
  await page
    .locator("header astro-island:not([ssr])")
    .first()
    .waitFor({ state: "attached" });
  await button.click();
  await expect(root).toHaveCSS("overflow-y", "hidden");
  // Without its scrollbar, the page keeps its width, so the bar stays.
  await flushFrames(page);
  await expect(menu).toBeVisible();

  await page.setViewportSize({ width: 920, height: 700 });
  await expect(menu).toBeHidden();
  await expect(root).not.toHaveCSS("overflow-y", "hidden");
  await page.setViewportSize(narrow);
  await expect(button).toBeVisible();
  await expect(menu).toBeHidden();
});
