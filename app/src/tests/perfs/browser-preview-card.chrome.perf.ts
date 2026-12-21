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

// The tabs gallery has a Next.js example, whose card shows browser chrome.
const recipePath = "/react/recipes/tabs/";

function getThemePanel(page: Page) {
  return page.getByRole("complementary", { name: "Theme" });
}

function getToc(page: Page) {
  return page.getByRole("navigation", { name: "On this page" });
}

// At 1440px, the open theme panel leaves no room for the table of contents. The
// folds change the width of the gallery cards on each step, and Chrome lays out
// the nested grids of the shell around each card. A size container query in the
// browser chrome of a card took over a second for each step.
// https://issues.chromium.org/issues/578117951
test(
  "open the theme panel on a page with a browser preview card",
  { tag: "@ci" },
  async ({ page, perf }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoAndSettle(page, recipePath);
    await perf.measure(
      async (page) => {
        await page.getByRole("button", { name: "Theme" }).click();
        // The panel column reaches its width, and the table of contents leaves
        // the accessibility tree, when the folds end.
        await expect(getThemePanel(page).locator("..")).toHaveCSS(
          "width",
          "320px",
        );
        await expect(getToc(page)).toBeHidden();
      },
      {
        setup: async (page) => {
          // Iteration pages load at the viewport of the perf project, and
          // preview frames keep their width through a resize, so the page loads
          // again.
          await page.setViewportSize({ width: 1440, height: 900 });
          await gotoAndSettle(page, recipePath);
          const card = page.getByRole("region", {
            name: "Tabs with the Next.js App Router",
          });
          await expect(
            card.getByRole("textbox", { name: "Address" }),
          ).toBeAttached();
          await expect(getToc(page)).toBeVisible();
        },
        verify: async (page) => {
          const toggle = page.getByRole("button", {
            name: "Theme",
            exact: true,
          });
          await expect(toggle).toHaveAttribute("aria-expanded", "true");
        },
      },
    );
  },
);
