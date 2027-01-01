/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Locator, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { withoutPlus } from "#app/test-utils/plus.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import { showDoDont, testDoDontFit } from "./drawings-do-dont.e2e-helper.ts";
import { readPixels, readPixelsBehind } from "./drawings-pixels.e2e-helper.ts";

const path = "/react/recipes/pattern/";

const names = {
  halo: "Text on a clear patch of a grid",
  cells: "A block that fits the squares of a grid",
};

testDoDontFit(path, {
  [names.halo]: {
    do: "Clear a patch behind the text.",
    dont: "Let the lines cross the letters.",
  },
  [names.cells]: {
    do: "Fit the block to whole squares.",
    dont: "Put the block anywhere on the grid.",
  },
});

function getRange(values: number[]) {
  return Math.max(...values) - Math.min(...values);
}

/** Returns the sides of the block that have a line of the grid along them. */
async function getSidesWithLine(page: Page, scene: Locator) {
  // The block is around the content with the title.
  const block = scene.getByText("Clay workshop").locator("xpath=../../..");
  const box = await block.boundingBox();
  if (!box) throw new Error("Missing box");
  // The block and the space of 3px around it.
  const rows = await readPixels(page, {
    x: Math.round(box.x) - 3,
    y: Math.round(box.y) - 3,
    width: Math.round(box.width) + 6,
    height: Math.round(box.height) + 6,
  });
  const surface = rows[6]?.[6]?.join();
  const columns = rows[0]?.map((_, x) => rows.map((row) => row[x])) ?? [];
  // A line goes along the whole side. The lines that end at the block cover
  // only a few pixels of it.
  const hasLine = (lines: typeof columns) =>
    lines.some((line) =>
      line.slice(4, -4).every((color) => color?.join() !== surface),
    );
  const sides = {
    left: columns.slice(0, 4),
    right: columns.slice(-4),
    top: rows.slice(0, 4),
    bottom: rows.slice(-4),
  };
  return Object.entries(sides)
    .filter(([, lines]) => hasLine(lines))
    .map(([side]) => side);
}

test("the lines go around the text and the block only in the good scenes", async ({
  page,
}) => {
  test.skip(...withoutPlus);
  await gotoAndSettle(page, path);

  const halo = await showDoDont(page, names.halo);
  for (const text of ["Night market", "Friday, 6 to 11 pm"]) {
    const clear = await readPixelsBehind(page, halo.good.getByText(text));
    expect(getRange(clear.flat())).toBeLessThan(10);
    const crossed = await readPixelsBehind(page, halo.bad.getByText(text));
    expect(getRange(crossed.flat())).toBeGreaterThan(50);
  }

  const cells = await showDoDont(page, names.cells);
  const sides = ["left", "right", "top", "bottom"];
  expect(await getSidesWithLine(page, cells.good)).toEqual(sides);
  expect(await getSidesWithLine(page, cells.bad)).toEqual([]);
});
