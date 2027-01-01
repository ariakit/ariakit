/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Locator } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import {
  expectReadableLabels,
  getLabels,
  showDrawing,
} from "./drawings.e2e-helper.ts";

const path = "/react/recipes/button/";

const names = {
  emphasis: "A card with one filled button",
  stack: "A save button and the button beside it",
  padding: "The space around the icon and the text",
  roundEnd: "The space at the round ends",
  count: "A count on the corner",
};

/** Reads the values of a drawing in the order of its labels. */
async function getValues(figure: Locator) {
  const texts = await getLabels(figure).allTextContents();
  return texts.map(Number);
}

/**
 * Returns a check that the drawing still has the height that it has now, so the
 * page below it stays in place when its text changes.
 */
async function expectSameHeight(figure: Locator) {
  const before = await figure.boundingBox();
  if (!before) throw new Error("Missing box");
  return async () => {
    const box = await figure.boundingBox();
    expect(box?.height).toBeCloseTo(before.height, 0);
  };
}

/** Checks that the box of the drawing doesn't cut off a button. */
async function expectWholeButtons(figure: Locator) {
  const box = figure.locator("[data-drawing-box]");
  const edge = await box.boundingBox();
  const buttons = await box.getByRole("button").all();
  expect(buttons.length).toBeGreaterThan(0);
  for (const button of buttons) {
    const rect = await button.boundingBox();
    if (!edge || !rect) throw new Error("Missing box");
    expect(rect.x).toBeGreaterThanOrEqual(edge.x);
    expect(rect.x + rect.width).toBeLessThanOrEqual(edge.x + edge.width);
  }
}

for (const [width, fontSize] of [
  [1440, 16],
  [1440, 20],
  [320, 16],
  [320, 20],
  [375, 24],
] as const) {
  test.describe(`at ${width}px with ${fontSize}px text`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await gotoAndSettle(page, path);
      await page.addStyleTag({
        content: `html { font-size: ${fontSize}px !important }`,
      });
    });

    test("the two cards fit, and their buttons work", async ({ page }) => {
      const figure = page.getByRole("figure", { name: names.emphasis });
      await figure.scrollIntoViewIfNeeded();
      const good = figure.getByRole("group", { name: "Do", exact: true });
      const bad = figure.getByRole("group", { name: "Don’t", exact: true });
      await expect(figure).toContainText("Do: Give the color to one action.");
      await expect(figure).toContainText("Don’t: Fill every button.");

      const goodBox = await good.boundingBox();
      const badBox = await bad.boundingBox();
      if (!goodBox || !badBox) throw new Error("Missing box");
      // Larger text needs more room, so the cards stack on a wide screen too.
      if (width < 640 || fontSize > 16) {
        expect(badBox.y).toBeGreaterThan(goodBox.y + goodBox.height);
      } else {
        expect(badBox.y).toBe(goodBox.y);
        // The line between them takes one pixel.
        expect(Math.abs(badBox.width - goodBox.width)).toBeLessThanOrEqual(1);
      }

      await good.getByRole("button", { name: "Publish" }).focus();
      for (const scene of [good, bad]) {
        for (const name of ["Publish", "Preview", "Discard"]) {
          const button = scene.getByRole("button", { name });
          await expect(button).toBeFocused();
          await page.keyboard.press("Tab");
        }
        const hidden = await scene.evaluate(
          (element) => element.scrollWidth - element.clientWidth,
        );
        expect(hidden).toBe(0);
      }
      // A button answers the pointer as it does on a page.
      const preview = bad.getByRole("button", { name: "Preview" });
      const getSurface = () =>
        preview.evaluate((button) => getComputedStyle(button).backgroundColor);
      const surface = await getSurface();
      await preview.hover();
      await expect.poll(getSurface).not.toBe(surface);
    });

    test("the stack keeps the button and Cancel in place", async ({ page }) => {
      const figure = await showDrawing(page, names.stack);
      const result = figure.getByRole("status");
      const cancel = figure.getByRole("button", { name: "Cancel" });
      const choose = (name: string) =>
        figure.getByRole("radio", { name, exact: true }).check();

      await choose("Save");
      await expect(result).toContainText("“Save changes” is the longest text");
      await expectReadableLabels(page, figure, 3);
      await expectWholeButtons(figure);
      const [buttonWidth = 0] = await getValues(figure);
      const place = await cancel.boundingBox();
      const expectHeight = await expectSameHeight(figure);
      for (const [name, text] of [
        ["Saving", "“Saving…” is shorter"],
        ["Saved", "“Saved” is shorter"],
      ] as const) {
        await choose(name);
        await expect(result).toContainText(text);
        await expect(result).toContainText(`still ${buttonWidth}px wide`);
        await expectReadableLabels(page, figure, 3);
        expect(await cancel.boundingBox()).toEqual(place);
        await expectHeight();
      }

      await figure.getByRole("switch", { name: "$stack" }).uncheck();
      await expect(result).toContainText("“Saved” makes the button only");
      await expectReadableLabels(page, figure, 2);
      await expectHeight();
      const [shortWidth = 0, moved = 0] = await getValues(figure);
      expect(moved).toBeGreaterThan(20);
      expect(shortWidth + moved).toBeCloseTo(buttonWidth, 0);
      const movedPlace = await cancel.boundingBox();
      expect(movedPlace?.x).toBeLessThan((place?.x ?? 0) - 20);
      await choose("Save");
      await expect(result).toContainText("the text of each state sets");
      await expectReadableLabels(page, figure, 1);
      expect(await cancel.boundingBox()).toEqual(place);
      await expectHeight();
    });

    test("the side has as much space as the top", async ({ page }) => {
      const figure = await showDrawing(page, names.padding);
      const slider = figure.getByRole("slider", { name: "Padding" });
      const choose = (name: string) =>
        figure.getByRole("radio", { name, exact: true }).check();
      for (const key of ["Home", "End"]) {
        await slider.press(key);
        await choose("Icon and text");
        await expectReadableLabels(page, figure, 5);
        await expectWholeButtons(figure);
        const expectHeight = await expectSameHeight(figure);
        const [top, side, above = 0, below = 0, textSide = 0] =
          await getValues(figure);
        expect(top).toBeGreaterThan(0);
        expect(side).toBe(top);
        // Each value is rounded to one decimal.
        expect(Math.abs(textSide - (above + below) / 2)).toBeLessThan(0.2);

        await choose("Icon");
        await expect(figure.getByRole("status")).toContainText("a square");
        await expectReadableLabels(page, figure, 2);
        await expectHeight();
        expect(await getValues(figure)).toEqual([top, side]);
        const box = await figure
          .getByRole("button", { name: "New project" })
          .boundingBox();
        expect(box?.width).toBeCloseTo(box?.height ?? 0, 0);

        await choose("Text");
        await expectReadableLabels(page, figure, 3);
        await expectHeight();
        expect(await getValues(figure)).toEqual([above, below, textSide]);
      }
    });

    test("only the text moves in at a round end", async ({ page }) => {
      const figure = await showDrawing(page, names.roundEnd);
      const slider = figure.getByRole("slider", { name: "Radius" });
      await expectReadableLabels(page, figure, 3);
      await expectWholeButtons(figure);
      const expectHeight = await expectSameHeight(figure);
      const [icon, room, plain] = await getValues(figure);
      // The area that two corners cut off, spread over the height.
      const radius = 1.25 * fontSize;
      expect(room).toBeCloseTo(radius * (1 - Math.PI / 4), 0);

      await slider.press("Home");
      await expect(figure.getByRole("status")).toContainText("Square corners");
      await expectReadableLabels(page, figure, 2);
      await expectHeight();
      expect(await getValues(figure)).toEqual([icon, plain]);
      // The smallest radius has the narrowest space to label.
      await slider.press("ArrowRight");
      await slider.press("ArrowRight");
      await expectReadableLabels(page, figure, 3);
    });

    test("the count moves in only when the curve would show", async ({
      page,
    }) => {
      const figure = await showDrawing(page, names.count);
      const result = figure.getByRole("status");
      const slider = figure.getByRole("slider", { name: "Radius" });
      await expect(result).toContainText("so it moves in by");
      await expectReadableLabels(page, figure, 2);
      await expectWholeButtons(figure);
      const expectHeight = await expectSameHeight(figure);
      await slider.press("Home");
      await expect(result).toHaveText("The count is centered on the corner.");
      await expectReadableLabels(page, figure, 1);
      await expectHeight();
      await slider.press("ArrowRight");
      await expect(result).toContainText("covers the whole curve");
      await expectReadableLabels(page, figure, 1);
      await expectHeight();
    });
  });
}

test("the values stay the same in dark mode and with forced colors", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  for (const [name, count] of [
    [names.stack, 3],
    [names.padding, 5],
    [names.roundEnd, 3],
    [names.count, 2],
  ] as const) {
    await page.emulateMedia({ colorScheme: "light", forcedColors: "none" });
    const figure = await showDrawing(page, name);
    await expect(getLabels(figure)).toHaveCount(count);
    const values = await getLabels(figure).allTextContents();
    await page.emulateMedia({ colorScheme: "dark" });
    await expectReadableLabels(page, figure, count);
    await expect(getLabels(figure)).toHaveText(values);
    await page.emulateMedia({ forcedColors: "active" });
    await expectReadableLabels(page, figure, count);
    // The button with a border gets wider there, but the others don't.
    if (name === names.stack) continue;
    await expect(getLabels(figure)).toHaveText(values);
  }
});
