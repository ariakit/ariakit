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
import { expectTocBarStill } from "#app/test-utils/toc.ts";

const recipePath = "/react/recipes/tooltip/";

// The first example of each gallery row at 1600px, which becomes the current
// link, and then the first section after the gallery. A cell of the tile map is
// named by its number and its title. Each step moves the rows on screen, so the
// bar glides again.
const steps = [
  { id: "disabled", link: /^\d+ Disabled Action$/ },
  { id: "sidebar", link: /^\d+ Collapsed Sidebar$/ },
  { id: "copy", link: /^\d+ Copy Feedback$/ },
  { id: "exact-timestamp", link: /^\d+ Exact Timestamp$/ },
  { id: "appearance", link: /^\d+ Colors and Shapes$/ },
  { id: "overview", link: "Overview" },
];

function getNav(page: Page) {
  return page.getByRole("navigation", { name: "On this page", exact: true });
}

// https://github.com/ariakit/ariakit/issues/8141
test("scroll through the gallery of a recipe page", async ({ page, perf }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await gotoAndSettle(page, recipePath);
  await perf.measure(
    async (page) => {
      for (const step of steps) {
        await page.evaluate((id) => {
          document.getElementById(id)?.scrollIntoView({ block: "start" });
        }, step.id);
        const link = getNav(page).getByRole("link", {
          name: step.link,
          exact: true,
        });
        await expect(link).toHaveAttribute("aria-current", "location");
        await expectTocBarStill(page, getNav(page));
      }
    },
    {
      setup: async (page) => {
        await page.setViewportSize({ width: 1600, height: 1000 });
        // The table of contents is an island, which marks a current link once
        // it hydrates.
        await expect(getNav(page).locator("[aria-current]")).toHaveCount(1);
        await expectTocBarStill(page, getNav(page));
      },
      verify: async (page) => {
        const link = getNav(page).getByRole("link", {
          name: "Overview",
          exact: true,
        });
        await expect(link).toHaveAttribute("aria-current", "location");
      },
    },
  );
});
