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

const path = "/react/recipes/slider/";

function getCenter(locator: Locator) {
  return locator.evaluate((element) => {
    const { left, right } = element.getBoundingClientRect();
    return (left + right) / 2;
  });
}

test("the thumb is above the mark of its value, inside the track", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "The way of a thumb");
  const place = figure.getByRole("slider", { name: "Place of the thumb" });
  const thickness = figure.getByRole("slider", {
    name: "Thickness of the track",
  });
  const result = figure.getByRole("status");
  const slider = figure.locator(".ui-slider").filter({
    has: page.getByRole("slider", { name: "Place of the thumb" }),
  });
  const thumb = slider.locator(".ui-slider-thumb");
  const marks = slider.locator(".ui-slider-mark");
  await expect(marks).toHaveCount(11);
  for (const { width, stop, text } of [
    { width: "2", stop: "10", text: "the thumb and the track end together" },
    { width: "20", stop: "10", text: "the thumb and the track end together" },
    { width: "32", stop: "16", text: "That leaves 6px around the thumb" },
  ]) {
    await thickness.fill(width);
    await expect(result).toContainText(text);
    // The value, and then the space at both ends of the track.
    for (const [index, value] of ["0", "50", "100"].entries()) {
      await place.fill(value);
      await expect(getLabels(figure)).toHaveText([value, stop, stop]);
      const mark = await getCenter(marks.nth(index * 5));
      await expect
        .poll(async () => Math.abs((await getCenter(thumb)) - mark))
        .toBeLessThan(1);
    }
  }
});

test("the values of the slider drawing stay in view on a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await gotoAndSettle(page, path);
  const figure = await showDrawing(page, "The way of a thumb");
  const place = figure.getByRole("slider", { name: "Place of the thumb" });
  const thickness = figure.getByRole("slider", {
    name: "Thickness of the track",
  });
  for (const thicknessKey of ["Home", "End"]) {
    await thickness.press(thicknessKey);
    for (const placeKey of ["Home", "End"]) {
      await place.press(placeKey);
      await expectReadableLabels(page, figure, 3);
    }
  }
});

test("the slider drawing has no values for the native control", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  await gotoAndSettle(page, path);
  const figure = page.getByRole("figure", { name: "The way of a thumb" });
  await figure.scrollIntoViewIfNeeded();
  await expect(figure.getByRole("status")).toContainText("the native slider", {
    timeout: 15_000,
  });
  await expect(getLabels(figure)).toHaveCount(0);
});
