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
import { routePhotos } from "#app/test-utils/photos.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";
import { showDoDont, testDoDontFit } from "./drawings-do-dont.e2e-helper.ts";
import { readPixels } from "./drawings-pixels.e2e-helper.ts";

const path = "/react/recipes/slider/";
const name = "A split slider below a photo";

// The examples of this page have no photos, so gotoAndSettle doesn't answer the
// ones of the drawing.
test.beforeEach(async ({ page }) => {
  await routePhotos(page);
});

testDoDontFit(path, {
  [name]: {
    do: "Put the slider on a plain surface.",
    dont: "Put the slider on a picture.",
  },
});

/** Returns the color of the ring above the thumb, and the color above it. */
async function getRing(page: Page, scene: Locator) {
  const thumb = await scene.locator(".ui-slider-thumb").boundingBox();
  if (!thumb) throw new Error("Missing box");
  const rows = await readPixels(page, {
    x: thumb.x + thumb.width / 2,
    y: thumb.y - 8,
    width: 1,
    height: 8,
  });
  // The ring is 3px wide. Its first and its last pixel can mix two colors.
  return { ring: rows[6]?.[0], around: rows[1]?.[0] };
}

test("the ring shows only on the photo, and both sliders work", async ({
  page,
}) => {
  await gotoAndSettle(page, path);
  const { good, bad } = await showDoDont(page, name);

  const plain = await getRing(page, good);
  expect(plain.ring).toEqual(plain.around);
  // The photo loads once it's near the window.
  await expect(bad.getByRole("img")).not.toHaveJSProperty("naturalWidth", 0);
  const photo = await getRing(page, bad);
  expect(photo.ring).not.toEqual(photo.around);

  for (const scene of [good, bad]) {
    const filter = await scene
      .getByRole("img")
      .evaluate((image) => getComputedStyle(image).filter);
    await expect(scene).toContainText("+0.2");
    await scene.getByRole("slider", { name: "Exposure" }).press("ArrowRight");
    await expect(scene).toContainText("+0.3");
    await expect(scene.getByRole("img")).not.toHaveCSS("filter", filter);
  }
});
