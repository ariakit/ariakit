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

const path = "/react/recipes/checkbox/";

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 320, height: 800 },
]) {
  test(`a chip keeps its width at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await gotoAndSettle(page, path);
    const figure = await showDrawing(page, "A chip that hides its check");
    const checked = figure.getByRole("switch", { name: "Checked" });
    const width = getLabels(figure).first();
    const shift = figure.getByText(/^label -?[\d.]+$/);
    // The first label is the width of the chip, in pixels before the zoom.
    await expect(width).toHaveText(/^\d+(\.\d)?$/);
    const chipWidth = await width.textContent();
    for (const [option, off] of [
      ["Centered", /^label 0$/],
      ["Hidden", /^label (?!0$)[\d.]+$/],
      ["Empty box", /^label (?!0$)[\d.]+$/],
    ] as const) {
      await figure.getByRole("radio", { name: option }).check();
      await expect(shift).toHaveText(off);
      await expect(width).toHaveText(`${chipWidth}`);
      await expectReadableLabels(page, figure, 3);
      await checked.check();
      // The label is beside the check, whatever the chip does without it.
      await expect(shift).toHaveText(/^label (?!0$)[\d.]+$/);
      await expect(width).toHaveText(`${chipWidth}`);
      await expectReadableLabels(page, figure, 3);
      await checked.uncheck();
    }
  });
}
