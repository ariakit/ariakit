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
import { expectHeard, expectSameHeight } from "./drawings-heard.e2e-helper.ts";
import {
  expectReadableLabels,
  getLabels,
  showDrawing,
} from "./drawings.e2e-helper.ts";

const path = "/react/recipes/carousel/";

function showParts(page: Page) {
  return showDrawing(page, "What a screen reader reads for each part");
}

test("the carousel drawing says what the browser gives for each part", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showParts(page);
  const line = figure
    .getByRole("list", { name: "Parts" })
    .getByRole("listitem");
  const carousel = figure.locator("[aria-roledescription=carousel]");
  const previous = figure.getByRole("button", { name: "Previous slide" });
  const next = figure.getByRole("button", { name: "Next slide" });
  const dot = figure.getByRole("tab", { selected: true });
  await expect(line).toHaveCount(5);
  const expectSlide = async (slide: number) => {
    const position = `${slide} of 4`;
    const shown = figure.getByRole("group", { name: position });
    const getButton = (name: string, end: number) =>
      slide === end ? [name, "button", "unavailable"] : [name, "button"];
    await expectHeard(line.nth(0), carousel, ["Landscapes", "carousel"]);
    await expectHeard(line.nth(1), previous, getButton("Previous slide", 1));
    await expectHeard(line.nth(2), shown, [position, "slide"]);
    await expectHeard(line.nth(3), next, getButton("Next slide", 4));
    await expectHeard(line.nth(4), dot, [
      `Slide ${slide}`,
      "tab",
      "selected",
      position,
    ]);
  };
  await expectSlide(1);
  for (const slide of [2, 3, 4]) {
    await next.click();
    await expectSlide(slide);
    await expect(
      carousel.getByText(`Showing slide ${slide} of 4`),
    ).toBeAttached();
  }
  // Without a label, people only hear that it's a carousel.
  await figure.getByRole("switch", { name: "aria-label" }).uncheck();
  await expectHeard(line.nth(0), carousel, ["no name", "carousel"]);
  // The drawing adds no landmark to the page.
  await expect(figure.getByRole("region")).toHaveCount(0);
});

test("the keys go through the carousel drawing in the order of its numbers", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showParts(page);
  // At the first slide, this button is unavailable, and still a stop.
  const previous = figure.getByRole("button", { name: "Previous slide" });
  await previous.focus();
  await expect(previous).toBeFocused();
  // The slides have no controls, so the row is a stop with a name, where the
  // arrow keys scroll it.
  await page.keyboard.press("Tab");
  await expect(
    figure.getByRole("group", { name: "Row of slides" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    figure.getByRole("button", { name: "Next slide" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(figure.getByRole("tab", { name: "Slide 1" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(figure.getByRole("tab", { name: "Slide 2" })).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(figure.getByRole("tab", { name: "Slide 1" })).toBeFocused();
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("Shift+Tab");
  }
  await expect(previous).toBeFocused();
});

test("the row of the slide width drawing is a Tab stop with a name", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "Slides with the gaps between them");
  await figure.getByRole("slider", { name: "Slides in view" }).focus();
  await page.keyboard.press("Shift+Tab");
  await expect(
    figure.getByRole("button", { name: "Next slide" }),
  ).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(
    figure.getByRole("group", { name: "Template slides" }),
  ).toBeFocused();
});

for (const width of [1280, 320]) {
  test(`each part of the carousel drawing has a number at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, path);
    const figure = await showParts(page);
    await expectReadableLabels(page, figure, 5);
    await expect(getLabels(figure)).toHaveText(["1", "2", "3", "4", "5"]);
    const next = figure.getByRole("button", { name: "Next slide" });
    for (let slide = 2; slide <= 4; slide++) {
      await expectSameHeight(figure, () => next.click());
      await expect(
        figure.getByRole("tab", { name: `Slide ${slide}` }),
      ).toHaveAttribute("aria-selected", "true");
    }
    // The slide still moves after its dot is selected, and its number with it.
    const last = figure.getByRole("group", { name: "4 of 4" });
    await expect
      .poll(() =>
        last.evaluate((slide) => {
          const row = slide.closest(".ui-carousel-scroller");
          if (!row) return Number.NaN;
          const box = slide.getBoundingClientRect();
          const rowBox = row.getBoundingClientRect();
          const center = (box.left + box.right) / 2;
          return Math.abs(center - (rowBox.left + rowBox.right) / 2);
        }),
      )
      .toBeLessThan(1);
    // The number of the dot follows the slide that shows.
    await expectReadableLabels(page, figure, 5);
  });
}
