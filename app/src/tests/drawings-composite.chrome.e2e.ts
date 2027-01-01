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
import { expectBrowserHeard, getHeard } from "./drawings-heard.e2e-helper.ts";
import { expectReadableLabels, showDrawing } from "./drawings.e2e-helper.ts";

const url = "/react/components/composite/";
const name = "each arrow key";
const keys = ["Right", "Left", "Down", "Up"];

/** Reads where the caption says that each key goes. */
async function getTargets(figure: Locator) {
  const caption = (await figure.getByRole("status").textContent()) ?? "";
  const moves = caption.matchAll(/(Right|Left|Down|Up) (?:goes )?to (\w+)/g);
  return new Map(Array.from(moves, ([, key, target]) => [key, target]));
}

for (const focusWrap of [false, true]) {
  for (const focusLoop of [false, true]) {
    test(`the arrow keys follow the grid drawing with focusWrap ${focusWrap} and focusLoop ${focusLoop}`, async ({
      page,
    }) => {
      await gotoAndSettle(page, url);
      const figure = await showDrawing(page, name);
      const caption = figure.getByRole("status");
      const wrap = figure.getByRole("switch", { name: "focusWrap" });
      const loop = figure.getByRole("switch", { name: "focusLoop" });
      await wrap.setChecked(focusWrap);
      await loop.setChecked(focusLoop);
      // The four corners and an item in the middle.
      for (const from of ["Euro", "Cent", "Registered", "Plus", "Divide"]) {
        const item = figure.getByRole("gridcell", { name: from });
        await item.click();
        await expect(caption).toContainText(`From ${from},`);
        const targets = await getTargets(figure);
        expect(targets.size).toBeGreaterThan(1);
        for (const key of keys) {
          await item.click();
          await page.keyboard.press(`Arrow${key}`);
          const target = targets.get(key) ?? from;
          await expect(
            figure.getByRole("gridcell", { name: target }),
            `${key} from ${from}`,
          ).toBeFocused();
        }
      }
    });
  }
}

test("the grid drawing says what the browser gives for each item", async ({
  page,
}) => {
  await gotoAndSettle(page, url);
  const figure = await showDrawing(page, name);
  const grid = ["Grid of symbols", "grid"];
  for (const item of ["Degree", "Euro", "Divide"]) {
    const cell = figure.getByRole("gridcell", { name: item });
    await cell.click();
    await expect.poll(() => getHeard(figure)).toEqual([grid, [item, "cell"]]);
    await expectBrowserHeard(cell, [item, "cell"]);
  }
  await expectBrowserHeard(figure.getByRole("grid"), grid);
});

for (const width of [1280, 320]) {
  test(`the grid drawing has room for its labels at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, url);
    const figure = await showDrawing(page, name);
    await expectReadableLabels(page, figure, 1);
    await figure.getByRole("switch", { name: "focusLoop" }).check();
    // Two ways go around the grid from each corner.
    for (const from of ["Euro", "Cent", "Plus", "Divide"]) {
      await figure.getByRole("gridcell", { name: from }).click();
      await expectReadableLabels(page, figure, 2);
    }
  });
}
