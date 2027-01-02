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

// The tabs gallery has a Next.js example, whose card shows browser chrome.
const recipePath = "/react/recipes/tabs/";

// At 1440px, the tiles of the gallery share rows, and at 1280px each one has a
// row. The new width changes the width of the gallery cards, and Chrome lays
// out the nested grids of the shell around each card. A size container query in
// the browser chrome of a card took over a second for each layout.
// https://issues.chromium.org/issues/578117951
test(
  "narrow the window on a page with a browser preview card",
  { tag: "@ci" },
  async ({ page, perf }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoAndSettle(page, recipePath);
    await perf.measure(
      async (page) => {
        await page.setViewportSize({ width: 1280, height: 900 });
        const grid = page.locator(".preview-grid");
        await expect
          .poll(() =>
            grid.evaluate((grid) => {
              const tiles = [...grid.children];
              const rows = new Set(
                tiles.map((tile) => tile.getBoundingClientRect().top),
              );
              return tiles.length / rows.size;
            }),
          )
          .toBe(1);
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
        },
      },
    );
  },
);
