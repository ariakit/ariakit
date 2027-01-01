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
import {
  expectSameHeight,
  getBrowserHeard,
  getHeard,
} from "./drawings-heard.e2e-helper.ts";
import { expectKeys } from "./drawings-keys.e2e-helper.ts";
import { expectReadableLabels, showDrawing } from "./drawings.e2e-helper.ts";

const url = "/react/components/toolbar/";
const name = "each key goes from a toolbar item";
const items = ["Undo", "Redo", "Bold", "Italic", "Link"];

for (const disabled of [false, true]) {
  test(`the keys follow the toolbar drawing with disabled ${disabled}`, async ({
    page,
  }) => {
    await gotoAndSettle(page, url);
    const figure = await showDrawing(page, name);
    await figure.getByRole("switch", { name: "disabled" }).setChecked(disabled);
    for (const from of items) {
      if (disabled && from === "Redo") continue;
      const targets = await expectKeys({
        page,
        figure,
        from,
        keys: ["Left", "Right", "Home", "End"],
        getItem: (name) => figure.getByRole("button", { name }),
      });
      // At an end, the key of that end goes nowhere.
      const isEnd = from === "Undo" || from === "Link";
      expect(targets.size).toBe(isEnd ? 3 : 4);
    }
  });
}

test("the toolbar drawing says what the browser gives for each item", async ({
  page,
}) => {
  await gotoAndSettle(page, url);
  const figure = await showDrawing(page, name);
  const expectHeard = async (toolbar: string, item: string[]) => {
    await expect
      .poll(() => getHeard(figure))
      .toEqual([[toolbar, "toolbar"], item]);
    expect(await getBrowserHeard(page)).toEqual(item);
    expect(await getBrowserHeard(page, "[role=toolbar]")).toEqual([
      toolbar,
      "toolbar",
    ]);
  };
  const bold = figure.getByRole("button", { name: "Bold" });
  await figure.getByRole("button", { name: "Undo" }).focus();
  await expectHeard("Text editing", ["Undo", "button"]);
  await bold.focus();
  await expectHeard("Text editing", ["Bold", "toggle button", "pressed"]);
  await page.keyboard.press("Space");
  await expectHeard("Text editing", ["Bold", "toggle button", "not pressed"]);
  await page.keyboard.press("Space");
  // Without the attributes, the button looks the same, and only the screen
  // reader misses them.
  const getColor = () =>
    bold.evaluate((element) => getComputedStyle(element).backgroundColor);
  const color = await getColor();
  await figure.getByRole("switch", { name: "aria-pressed" }).uncheck();
  await figure.getByRole("switch", { name: "aria-label" }).uncheck();
  await bold.focus();
  await expectHeard("no name", ["Bold", "button"]);
  expect(await getColor()).toBe(color);
});

test("the Tab key goes back to the last item of the toolbar drawing", async ({
  page,
}) => {
  await gotoAndSettle(page, url);
  const figure = await showDrawing(page, name);
  const italic = figure.getByRole("button", { name: "Italic" });
  await italic.focus();
  await page.keyboard.press("Tab");
  await expect(
    figure.getByRole("switch", { name: "aria-label" }),
  ).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(italic).toBeFocused();
});

// At 900px, only the longest line wraps.
for (const width of [1280, 900, 320]) {
  test(`the toolbar drawing has room for its labels at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, url);
    const figure = await showDrawing(page, name);
    // Next to an end or at it, one label has two keys, and the key of the end
    // itself has none at the end.
    const counts = [2, 3, 4, 3, 2];
    for (const [index, from] of items.entries()) {
      await expectSameHeight(figure, () =>
        figure.getByRole("button", { name: from }).focus(),
      );
      await expect(figure.getByRole("status")).toContainText(`From ${from},`);
      await expectReadableLabels(page, figure, counts[index] ?? 0);
    }
  });
}
