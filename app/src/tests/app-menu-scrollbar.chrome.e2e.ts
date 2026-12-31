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
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";

// Headless Chrome hides scrollbars, and on a Mac, it shows them over the page.
// A scrollbar that takes room makes the shell narrower than the window.
test.use({
  launchOptions: {
    ignoreDefaultArgs: ["--hide-scrollbars"],
    args: ["--disable-features=OverlayScrollbar"],
  },
});

/**
 * Expects the menu to stay open. A bar that hides closes it on a later frame,
 * and then the menu fades out, so this waits longer than that.
 */
async function expectOpenMenu(page: Page) {
  await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
  await page.waitForTimeout(500);
  await expect(
    page.getByRole("button", { name: "Menu, Tooltip" }),
  ).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
}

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
  await expectOpenMenu(page);

  await page.setViewportSize({ width: 920, height: 700 });
  await expect(menu).toBeHidden();
  await expect(root).not.toHaveCSS("overflow-y", "hidden");
  await page.setViewportSize(narrow);
  await expect(button).toBeVisible();
  await expect(menu).toBeHidden();
});

test("the menu stays open in a browser that can't keep the room of the scrollbar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 700 });
  await gotoAndSettle(page, "/react/recipes/tooltip/");
  await expect(page.locator("html")).toHaveJSProperty("clientWidth", 885);
  // Safari before 18.2 ignores these rules.
  const deleted = await page.evaluate(() => {
    let count = 0;
    for (const sheet of document.styleSheets) {
      for (const [index, rule] of [...sheet.cssRules].entries()) {
        if (!(rule instanceof CSSSupportsRule)) continue;
        if (!rule.cssText.includes("data-app-sheet-open")) continue;
        sheet.deleteRule(index);
        count += 1;
        break;
      }
    }
    return count;
  });
  expect(deleted).toBe(1);
  await page
    .locator("header astro-island:not([ssr])")
    .first()
    .waitFor({ state: "attached" });
  await page.getByRole("button", { name: "Menu, Tooltip" }).click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expectOpenMenu(page);
  // The bar shows in a narrow window with any scrollbar, so the page can lock.
  const root = page.locator("html");
  await expect(root).not.toHaveCSS("overflow-y", "hidden");
  await page.setViewportSize({ width: 890, height: 700 });
  await expect(root).toHaveCSS("overflow-y", "hidden");
  await expectOpenMenu(page);
  await page.setViewportSize({ width: 920, height: 700 });
  await expect(menu).toBeHidden();
});
