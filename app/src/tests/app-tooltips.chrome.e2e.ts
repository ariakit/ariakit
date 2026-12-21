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
import { hoverPastShowTimeout, SHOW_TIMEOUT } from "#app/test-utils/tooltip.ts";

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

test("names the header buttons with tooltips on hover and focus", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoAndSettle(page, recipePath);
  const toggle = page.getByRole("button", {
    name: "Toggle navigation",
    exact: true,
  });
  await hoverUntilTooltip(
    page,
    toggle,
    page.getByRole("tooltip", { name: "Toggle navigation", exact: true }),
  );
  await page.mouse.move(0, 0);
  await expect(
    page.getByRole("tooltip", { name: "Toggle navigation", exact: true }),
  ).toBeHidden();
  // A Tab press makes the focus visible, which shows the tooltip.
  await toggle.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(toggle).toBeFocused();
  await expect(
    page.getByRole("tooltip", { name: "Toggle navigation", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("tooltip", { name: "Toggle navigation", exact: true }),
  ).toBeHidden();
});

test("keeps the layout script wiring on the tooltip buttons", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoAndSettle(page, recipePath);
  // The layout script added the click listener before the island hydrated.
  const toggle = page.getByRole("button", {
    name: "Toggle navigation",
    exact: true,
  });
  await hoverUntilTooltip(
    page,
    toggle,
    page.getByRole("tooltip", { name: "Toggle navigation", exact: true }),
  );
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(
    page.getByRole("navigation", { name: "Site", exact: true }),
  ).not.toBeVisible();
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(
    page.getByRole("navigation", { name: "Site", exact: true }),
  ).toBeVisible();
});

test("renders the theme buttons without tooltips", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoAndSettle(page, recipePath);
  // The tooltip button islands hydrate together, so a theme button tooltip
  // would show on hover after this one shows.
  await hoverUntilTooltip(
    page,
    page.getByRole("button", { name: "Toggle navigation", exact: true }),
    page.getByRole("tooltip", { name: "Toggle navigation", exact: true }),
  );
  const theme = page.getByRole("button", { name: "Theme", exact: true });
  await hoverPastShowTimeout(page, theme);
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await theme.click();
  await expect(
    page.getByRole("complementary", { name: "Theme", exact: true }),
  ).toBeVisible();
  await hoverPastShowTimeout(
    page,
    page.getByRole("button", { name: "Close theme", exact: true }),
  );
  await expect(page.getByRole("tooltip")).toHaveCount(0);
});

test("keeps the header controls at the start of the header", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoAndSettle(page, recipePath);
  // The Open menu button is hidden at this width. Its island must not leave an
  // empty flex item and a gap before the Toggle navigation button.
  const offset = await page
    .getByRole("button", { name: "Toggle navigation", exact: true })
    .evaluate((element) => {
      const start = element.closest(".ui-shell-start");
      if (!start) return null;
      const padding = Number.parseFloat(
        getComputedStyle(start).paddingInlineStart,
      );
      const startEdge = start.getBoundingClientRect().left + padding;
      return element.getBoundingClientRect().left - startEdge;
    });
  expect(offset).toBe(0);
});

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
