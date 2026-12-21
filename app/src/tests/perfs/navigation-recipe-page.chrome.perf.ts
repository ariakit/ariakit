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

// Of the navigation, tabs, and app-shell recipe pages, this one takes the most
// style time, with over 300 layers in its gallery and the site shell. A change
// to shared layer or style recipe rules shows in its rows.
const recipePath = "/react/recipes/navigation/";

// The site navigation marks the link of this page as current, and the link is a
// layer.
function getCurrentLink(page: Page) {
  return page
    .getByRole("navigation", { name: "Site" })
    .getByRole("link", { name: "Navigation" });
}

test(
  "load the navigation recipe page",
  { tag: "@ci" },
  async ({ page, perf }) => {
    await gotoAndSettle(page, recipePath);
    await perf.measurePageLoad();
  },
);

test(
  "restyle the navigation recipe page",
  { tag: "@ci" },
  async ({ page, perf }) => {
    await gotoAndSettle(page, recipePath);
    await perf.measure(
      async (page) => {
        // No rule reads this property, but it inherits, so Chrome computes the
        // style of every rendered element again and nothing on the page
        // changes. A color scheme change would also start transitions on the
        // page.
        await page.evaluate(() => {
          document.documentElement.style.setProperty("--perf-restyle", "1");
        });
        await expect(getCurrentLink(page)).toHaveCSS("--perf-restyle", "1");
      },
      {
        // The harness lets the page settle after setup, so late work from the
        // load stays out of the measurement.
        setup: (page) =>
          expect(getCurrentLink(page)).toHaveAttribute("aria-current", "page"),
      },
    );
  },
);
