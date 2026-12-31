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

const path = "/react/recipes/blockquote/";
const name = "The bar beside a quote";

/** Returns where the first line of the text in an element starts. */
function getTextStart(element: Locator) {
  return element.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    return range.getClientRects()[0]?.left;
  });
}

test("the blockquote drawing shows the bar without the outer line spacing", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, name);
  const leading = figure.getByRole("slider", { name: "Line height" });
  const result = figure.getByRole("status");
  // The quote has two lines of 16px text.
  for (const [value, height, space] of [
    ["1.2", "35.2", "1.6"],
    ["1.5", "40", "4"],
    ["2", "48", "8"],
  ] as const) {
    await leading.fill(value);
    await expect(getLabels(figure)).toHaveText([height, space, space]);
    await expect(result).toHaveText(
      `The bar is ${height}px tall. It leaves out ${space}px above the first line and below the last one.`,
    );
  }
});

test("the quote and its caption keep one edge with quotation marks", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, name);
  const quote = figure.getByText("Say one thing at a time.");
  const caption = figure.getByText("Mira Okafor");
  const start = await getTextStart(quote);
  expect(start).toBeGreaterThan(0);
  expect(await getTextStart(caption)).toBeCloseTo(start ?? 0, 0);
  await figure.getByRole("switch", { name: "Quotation marks" }).check();
  await expect(figure.getByRole("status")).toContainText(
    "The first mark hangs before the text",
  );
  expect(await getTextStart(quote)).toBeCloseTo(start ?? 0, 0);
});

for (const [width, fontSize] of [
  [1440, 16],
  [1440, 20],
  [320, 16],
  [320, 20],
  // The zoom follows the font too, not only the width of the drawing.
  [640, 24],
] as const) {
  test(`the blockquote drawing fits at ${width}px with ${fontSize}px text`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, path);
    await page.addStyleTag({
      content: `html { font-size: ${fontSize}px !important }`,
    });
    const figure = await showDrawing(page, name);
    const leading = figure.getByRole("slider", { name: "Line height" });
    await figure.getByRole("switch", { name: "Quotation marks" }).check();
    for (const key of ["Home", "End"]) {
      await leading.press(key);
      await expectReadableLabels(page, figure, 3);
      // The box of the drawing would cut off a quote that is too large.
      await expect(figure.getByRole("figure")).toBeInViewport({ ratio: 1 });
    }
  });
}
