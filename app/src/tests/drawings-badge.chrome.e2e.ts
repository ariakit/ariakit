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

const path = "/react/recipes/badge/";

test("the badge drawing keeps the capitals in the middle", async ({ page }) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "A heading and its badge");
  const size = figure.getByRole("slider", { name: "Badge size" });
  const result = figure.getByRole("status");
  for (const value of ["0.5", "0.625", "0.8125", "0.9375"]) {
    await size.fill(value);
    // The first space is above the capitals of the badge, the second one below.
    await expect(getLabels(figure)).toHaveText([/^\d+(\.\d)?$/, /^\d/]);
    await expect(result).toContainText("The capitals of the badge start");
    const [above, below] = await getLabels(figure).allTextContents();
    expect(Number(above)).toBeGreaterThan(0);
    expect(Math.abs(Number(above) - Number(below))).toBeLessThan(0.2);
  }
  await size.press("End");
  await expect(getLabels(figure)).toHaveText(["0", "0"]);
  await expect(result).toContainText("Both texts have the same size");
});

for (const fontSize of [16, 20]) {
  test(`the badge drawing has room for its values on a phone with ${fontSize}px text`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await gotoAndSettle(page, path);
    await page.addStyleTag({
      content: `html { font-size: ${fontSize}px !important }`,
    });
    const figure = await showDrawing(page, "A heading and its badge");
    const size = figure.getByRole("slider", { name: "Badge size" });
    for (const key of ["Home", "End"]) {
      await size.press(key);
      await expectReadableLabels(page, figure, 2);
      // The largest badge isn't cut off either.
      const stage = await figure.locator("[data-drawing-box]").boundingBox();
      const badge = await figure.locator(".ui-badge").boundingBox();
      expect(badge && stage).toBeTruthy();
      expect((badge?.x ?? 0) + (badge?.width ?? 0)).toBeLessThanOrEqual(
        (stage?.x ?? 0) + (stage?.width ?? 0),
      );
    }
  });
}
