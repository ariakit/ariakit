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

// The header has another part for the Plus link, which doesn't show here.
const topPart = 'astro-island > [data-app-ruler-part="top"]';
const startPart = '[data-app-ruler-part="start"]';
const endPart = '[data-app-ruler-part="end"]';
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
  // The part covers the start ruler, beside the navigation.
  const ruler = '[data-app-ruler="start"]';
  await expectSamePlace(page, [startPart, "left"], [ruler, "left"]);
  await expectSamePlace(page, [startPart, "right"], [ruler, "right"]);
}

async function expectRowsPart(page: Page) {
  await expectSamePlace(page, [endPart, "top"], [firstRow, "top"]);
  await expectSamePlace(page, [endPart, "bottom"], [lastRow, "bottom"]);
  // The part covers the end ruler, beside the contents.
  const ruler = '[data-app-ruler="end"]';
  await expectSamePlace(page, [endPart, "left"], [ruler, "left"]);
  await expectSamePlace(page, [endPart, "right"], [ruler, "right"]);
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

// A page that bounces at its edges moves what sticks to the screen, such as the
// header, but nothing fixed to it. A test can't make a page bounce, so this one
// moves the header and the sidebars.
test("active parts move with the header and the sidebars of their links", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await gotoAndSettle(page, recipePath);
  for (const [box, part, link] of [
    [".ui-shell-header:has(#app-section-navigation)", topPart, currentSection],
    ["#app-navigation", startPart, currentPage],
    ["#app-toc", endPart, firstRow],
  ] as const) {
    const getGap = async () => ({
      x: await getDistance(page, [part, "left"], [link, "left"]),
      y: await getDistance(page, [part, "top"], [link, "top"]),
    });
    const gap = await getGap();
    const left = await page.locator(part).evaluate((element) => {
      return element.getBoundingClientRect().left;
    });
    await page.locator(box).evaluate((element) => {
      element.style.translate = "30px 20px";
    });
    await expect
      .poll(() =>
        page
          .locator(part)
          .evaluate((element) => element.getBoundingClientRect().left),
      )
      .toBeCloseTo(left + 30, 0);
    const movedGap = await getGap();
    expect(movedGap.x).toBeCloseTo(gap.x, 0);
    expect(movedGap.y).toBeCloseTo(gap.y, 0);
  }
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

test("the bounding box of a tile shows over the top ruler until their edges pass", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await gotoAndSettle(page, recipePath);
  const selection = page.locator("[data-app-ruler-selection]");
  await expect(selection).toBeHidden();
  // The link puts the top line of the tile on the line of the ruler, and makes
  // the tile active.
  await page
    .getByRole("navigation", { name: "On this page" })
    .getByRole("link", { name: "Header with Icon" })
    .click();
  const box = "[data-app-ruler-selection]";
  const tile = "[data-preview-tile][data-preview-active]";
  await expect(page.locator(tile)).toHaveCount(1);
  await expect(selection).toBeVisible();
  await expectSamePlace(page, [box, "top"], [tile, "top"]);
  await expectSamePlace(page, [box, "left"], [tile, "left"]);
  await expectSamePlace(page, [box, "right"], [tile, "right"]);
  // The ring is the only edge of the focused tile.
  await expect(page.locator(tile)).toHaveCSS("outline-style", "none");
  // The squares reach the ruler before the tile does, and stay whole over it.
  await page.evaluate(() => window.scrollBy(0, -3));
  await expectSamePlace(page, [box, "top"], [tile, "top"]);
  await expect(selection).toBeVisible();
  await page.evaluate(() => window.scrollBy(0, -3));
  await expect(selection).toBeHidden();
  // Past the edge, the tile goes under the ruler with its bounding box.
  await page.evaluate(() => window.scrollBy(0, 8));
  await expect(selection).toBeHidden();
  await page.evaluate(() => window.scrollBy(0, -2));
  await expect(selection).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(tile)).toHaveCount(0);
  await expect(selection).toBeHidden();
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
