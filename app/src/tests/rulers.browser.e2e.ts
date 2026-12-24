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

// CSS anchors place the active parts of the rulers, and each browser keeps them
// beside their links in its own way, so these tests run in every desktop
// browser.

const recipePath = "/react/recipes/dialog/";

const topPart = '[data-app-ruler-part="top"]';
const startPart = '[data-app-ruler-part="start"]';
const endFill = "[data-app-ruler-fill]";
const endCover = "[data-app-ruler-cover]";
const currentSection = "#app-section-navigation [aria-current]";
const currentPage = "#app-navigation [aria-current]";
const firstRow = "#app-toc [data-range-start]";
const lastRow = "#app-toc [data-range-end]";

type Side = "left" | "right" | "top" | "bottom";

/** Returns how far the side of an element is from the side of another one. */
function getDistance(
  page: Page,
  [selector, side]: [string, Side],
  [otherSelector, otherSide]: [string, Side],
) {
  return page.evaluate(
    ({ selector, side, otherSelector, otherSide }) => {
      const element = document.querySelector(selector);
      const other = document.querySelector(otherSelector);
      if (!element || !other) return Number.NaN;
      const value = element.getBoundingClientRect()[side];
      return Math.abs(value - other.getBoundingClientRect()[otherSide]);
    },
    { selector, side, otherSelector, otherSide },
  );
}

async function expectSamePlace(
  page: Page,
  a: [string, Side],
  b: [string, Side],
) {
  await expect
    .poll(() => getDistance(page, a, b), {
      message: `${a.join(" ")} at ${b.join(" ")}`,
    })
    .toBeLessThan(1);
}

async function expectSectionPart(page: Page) {
  await expectSamePlace(page, [topPart, "left"], [currentSection, "left"]);
  await expectSamePlace(page, [topPart, "right"], [currentSection, "right"]);
  // The part covers the top ruler, right below the header.
  const ruler = '[data-app-ruler="top"]';
  await expectSamePlace(page, [topPart, "top"], [ruler, "top"]);
  await expectSamePlace(page, [topPart, "bottom"], [ruler, "bottom"]);
}

async function expectPagePart(page: Page) {
  await expectSamePlace(page, [startPart, "top"], [currentPage, "top"]);
  await expectSamePlace(page, [startPart, "bottom"], [currentPage, "bottom"]);
}

// The end part is a fill from the first row on screen and a cover after the
// last one.
async function expectRowsPart(page: Page) {
  await expectSamePlace(page, [endFill, "top"], [firstRow, "top"]);
  await expectSamePlace(page, [endCover, "top"], [lastRow, "bottom"]);
}

test("active parts stay beside their links while the page scrolls", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await gotoAndSettle(page, recipePath);
  const toc = page.getByRole("navigation", { name: "On this page" });
  await expectSectionPart(page);
  await expectPagePart(page);
  await expectRowsPart(page);
  // The contents scroll with the hero first, and then stick below the header.
  for (const scrollY of [150, 600, 1400]) {
    await page.evaluate((y) => window.scrollTo(0, y), scrollY);
    await expectSectionPart(page);
    await expectPagePart(page);
    await expectRowsPart(page);
  }
  // The rows of the last section at the end of the page.
  await toc.getByRole("link", { name: "Accessibility" }).click();
  await expect(
    toc.getByRole("link", { name: "Accessibility" }),
  ).toHaveAttribute("aria-current", "location");
  await expect(page.locator(lastRow)).toHaveText("Accessibility");
  await expectRowsPart(page);
});

test("the active page part follows its link in a navigation that scrolls", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await gotoAndSettle(page, recipePath);
  const link = page.locator(currentPage);
  await expectPagePart(page);
  const { top } = await link.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    let box = element.parentElement;
    while (box && box.scrollHeight <= box.clientHeight + 40) {
      box = box.parentElement;
    }
    box?.scrollBy({ top: 40, behavior: "instant" });
    return { top: rect.top };
  });
  await expect
    .poll(() => link.evaluate((el) => el.getBoundingClientRect().top))
    .toBeLessThan(top);
  await expectPagePart(page);
});

test("active parts move to the links of the next page", async ({ page }) => {
  // Two client navigations each fetch a page, which can take as long as a page
  // load on a slow runner.
  test.setTimeout(test.info().timeout * 2);
  await page.setViewportSize({ width: 1440, height: 800 });
  await gotoAndSettle(page, recipePath);
  await page
    .getByRole("navigation", { name: "Site" })
    .getByRole("link", { name: "Tooltip" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Tooltip", level: 1 }),
  ).toBeVisible({ timeout: 0 });
  await expect(page.locator(currentPage)).toContainText("Tooltip");
  await expectSectionPart(page);
  await expectPagePart(page);
  await expectRowsPart(page);
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Styles" })
    .click();
  await expect(page).toHaveURL(/\/tailwind\/styles\//, { timeout: 0 });
  await expect(page.locator(currentSection)).toHaveText("Styles");
  await expectSectionPart(page);
  await expectPagePart(page);
  await expectRowsPart(page);
});
