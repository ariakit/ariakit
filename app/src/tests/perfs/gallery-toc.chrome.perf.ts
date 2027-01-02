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

// These tests run without the private folder, so no example of this gallery can
// need Ariakit Plus. It would leave the gallery and move the others.
const recipePath = "/react/recipes/checkbox/";

// The first example of each gallery row at 1600px, which becomes the current
// link, and then a section after the gallery. The line of each row follows how
// much its section is the one being read.
const steps = [
  { id: "filter-chips", link: "Filter Chips" },
  { id: "floating-check", link: "Floating Check" },
  { id: "card-badges", link: "Card Badges" },
  { id: "selection-limit", link: "Selection Limit" },
  { id: "descriptions", link: "Descriptions" },
  { id: "cards-without-marks", link: "Cards Without Marks" },
  { id: "switch", link: "13 Switch" },
  { id: "accessibility", link: "Accessibility" },
];

function getNav(page: Page) {
  return page.getByRole("navigation", { name: "On this page" });
}

/**
 * Loads the drawing of the last step, which would load during the measure.
 */
async function loadLastDrawing(page: Page) {
  const drawing = page.getByRole("figure", { name: /^What a screen reader/ });
  await drawing.evaluate((element) => {
    element.scrollIntoView({ block: "start" });
  });
  // Its lines show once it loaded and read the checkboxes.
  await expect(drawing.locator("[data-heard]:visible").first()).toBeVisible({
    timeout: 15_000,
  });
}

/**
 * Loads the drawing right below the gallery, which comes into view in the last
 * step of the gallery and would load during the measure.
 */
async function loadDrawing(page: Page) {
  const drawing = page.getByRole("figure", { name: /^The parts of/ });
  // The examples of the gallery load 200px before they come into view. The
  // extra distance keeps them from loading early with the drawing.
  await drawing.evaluate((element) => {
    element.scrollIntoView({ block: "start" });
    window.scrollBy(0, 150);
  });
  // Its names show once it loaded and measured its parts, and its lines then
  // draw themselves.
  await expect(drawing.getByRole("tablist")).toHaveCSS("opacity", "1", {
    timeout: 15_000,
  });
  await drawing.evaluate(async (element) => {
    const animations = element.getAnimations({ subtree: true });
    await Promise.all(animations.map((animation) => animation.finished));
  });
  await page.evaluate(() => window.scrollTo(0, 0));
}

// https://github.com/ariakit/ariakit/issues/8141
test(
  "scroll through the gallery of the Checkbox page",
  { tag: "@ci" },
  async ({ page, perf }) => {
    await page.setViewportSize({ width: 1600, height: 1000 });
    await gotoAndSettle(page, recipePath);
    await perf.measure(
      async (page) => {
        for (const step of steps) {
          await page.evaluate((id) => {
            document.getElementById(id)?.scrollIntoView({ block: "start" });
          }, step.id);
          const link = getNav(page).getByRole("link", { name: step.link });
          await expect(link).toHaveAttribute("aria-current", "location");
          await expectTocBarStill(page, getNav(page));
        }
      },
      {
        setup: async (page) => {
          await page.setViewportSize({ width: 1600, height: 1000 });
          await loadLastDrawing(page);
          await loadDrawing(page);
          // The table of contents is an island, which marks a current link once
          // it hydrates.
          await expect(getNav(page).locator("[aria-current]")).toHaveCount(1);
          await expectTocBarStill(page, getNav(page));
        },
        verify: async (page) => {
          const link = getNav(page).getByRole("link", {
            name: "Accessibility",
          });
          await expect(link).toHaveAttribute("aria-current", "location");
        },
      },
    );
  },
);
