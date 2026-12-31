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
import { flushFrames, gotoAndSettle } from "#app/test-utils/preview.ts";
import { getContrasts, showContrastDrawing } from "./drawings.e2e-helper.ts";

const path = "/react/recipes/toggle-button/";

test("only the inverted button stands out on light and dark pages", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showContrastDrawing(page, "pressed buttons");
  const lightness = figure.getByRole("slider", {
    name: "Lightness of the page",
  });
  // The ranges of the site in light and dark mode, and then a page in between.
  for (const { value, inverted, colored } of [
    { value: "100", inverted: true, colored: true },
    { value: "95", inverted: true, colored: true },
    { value: "15", inverted: true, colored: true },
    { value: "0", inverted: true, colored: true },
    { value: "45", inverted: false, colored: false },
  ]) {
    await lightness.fill(value);
    // The drawing measures the new page on the next frame, and the values of
    // the last page can also be right.
    await flushFrames(page);
    await expect
      .poll(async () => {
        const [first = 0, second = 0, third = 0] = await getContrasts(figure);
        return {
          inverted: first > 14,
          colored: second >= 3,
          quiet: third > 1 && third < 2,
        };
      })
      .toEqual({ inverted, colored, quiet: true });
  }
});

test("the names of the pressed buttons fit on a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await gotoAndSettle(page, path);
  const figure = await showContrastDrawing(page, "pressed buttons");
  const names = figure.getByRole("listitem").locator(".truncate");
  await expect(names).toHaveText([
    "$selectedInvert",
    "$selectedLayer=“danger”",
    "$selectedOffset={2}",
  ]);
  const cut = await names.evaluateAll((elements) =>
    elements.filter((element) => element.scrollWidth > element.clientWidth),
  );
  expect(cut).toHaveLength(0);
});
