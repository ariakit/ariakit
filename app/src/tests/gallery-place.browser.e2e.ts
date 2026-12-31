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

test("the gallery stays in the window as the table of contents gets its column", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 900 });
  await gotoAndSettle(page, "/react/recipes/app-shell/");
  // Records how far the gallery goes past the window, on each frame.
  await page.evaluate(() => {
    const output = document.createElement("output");
    output.id = "largest-overflow";
    output.hidden = true;
    document.documentElement.append(output);
    let largest = Number.NEGATIVE_INFINITY;
    const record = () => {
      const gallery = document.querySelector("[data-tile-band]");
      const { right = 0 } = gallery?.getBoundingClientRect() ?? {};
      const { clientWidth } = document.documentElement;
      largest = Math.max(largest, Math.round(right - clientWidth));
      output.value = String(largest);
      requestAnimationFrame(record);
    };
    record();
  });
  await page.setViewportSize({ width: 1512, height: 900 });
  const list = page
    .getByRole("navigation", { name: "On this page" })
    .locator("xpath=..");
  await expect(list).toHaveCSS("width", "304px");
  await expect(page.locator("#largest-overflow")).toHaveText("0");
});

// From 1216px, the gallery goes over the table of contents, so its place
// doesn't come from the columns of main alone.
for (const width of [1240, 1440, 1920]) {
  test(`the gallery goes from the site navigation to the lines at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoAndSettle(page, "/react/recipes/app-shell/");
    const grid = await page.locator(".preview-grid").first().boundingBox();
    const navigation = await page
      .getByRole("navigation", { name: "Site" })
      .boundingBox();
    if (!grid || !navigation) throw new Error("A box is missing");
    const gutter = 28;
    const linesWidth = 56;
    const end = await page.evaluate(() => document.documentElement.clientWidth);
    expect(grid.x).toBeCloseTo(navigation.x + navigation.width + gutter, 0);
    expect(grid.x + grid.width).toBeCloseTo(end - linesWidth - gutter, 0);
  });
}
