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
  expectReadableLabels,
  getLabels,
  showDrawing,
} from "./drawings.e2e-helper.ts";

test("the skeleton drawing has a placeholder as tall as its content", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/skeleton/");
  const figure = await showDrawing(page, "placeholder and the content");
  const shown = figure.getByRole("slider", { name: "Content over" });
  const result = figure.getByRole("status");
  const copies = figure.locator("[data-copy]");

  // The content of the page can be behind the placeholder or in front of it.
  for (const key of ["Home", "End"]) {
    await shown.press(key);
    await expect(getLabels(figure)).toHaveText([/^line \d/, /^bar \d/]);
    await expect(result).toContainText("Both are equally tall");
  }
  const heights = await copies.evaluateAll((elements) =>
    elements.map((copy) => copy.getBoundingClientRect().height),
  );
  expect(heights).toHaveLength(2);
  expect(heights[0]).toBeGreaterThan(0);
  expect(heights[1]).toBeCloseTo(heights[0] ?? 0, 0);

  // The bar is shorter than the line of the name.
  const [line, bar] = (await getLabels(figure).allTextContents()).map((text) =>
    Number(text.replace(/^\D+/, "")),
  );
  expect(bar).toBeGreaterThan(0);
  expect(line).toBeGreaterThan(bar ?? 0);
});

for (const fontSize of [16, 20]) {
  test(`the skeleton drawing has room for its values at 320px with a font size of ${fontSize}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await gotoAndSettle(page, "/react/recipes/skeleton/");
    await page.addStyleTag({
      content: `html { font-size: ${fontSize}px !important }`,
    });
    const figure = await showDrawing(page, "placeholder and the content");
    await expectReadableLabels(page, figure, 2);
  });
}
