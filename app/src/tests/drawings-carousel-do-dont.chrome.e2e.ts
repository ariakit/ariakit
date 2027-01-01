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
import { showDoDont, testDoDontFit } from "./drawings-do-dont.e2e-helper.ts";
import { readPixelsBehind } from "./drawings-pixels.e2e-helper.ts";

const path = "/react/recipes/carousel/";
const name = "White text on photos with a dark gradient";

// White text has a contrast of 4.5:1 with this gray, and more with a darker
// one.
const LIGHTEST_GRAY = 0x76;

testDoDontFit(path, {
  [name]: {
    do: "Put a dark gradient behind the text.",
    dont: "Put white text right on a photo.",
  },
});

test("the gradient keeps white text readable on a white photo", async ({
  page,
}) => {
  // Not gotoAndSettle, which would answer the photos with a dark picture.
  await page.route("https://images.unsplash.com/**", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="white"/></svg>',
    }),
  );
  await page.goto(path);
  const { good, bad } = await showDoDont(page, name);

  // The buttons and the dots work in both scenes, each on its own.
  await good.getByRole("button", { name: "Next slide" }).click();
  await expect(good.getByRole("tab", { name: "Slide 2" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(bad.getByRole("tab", { name: "Slide 1" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await bad.getByRole("tab", { name: "Slide 2" }).click();
  for (const scene of [good, bad]) {
    // The photos load once they are near the window.
    const photo = scene.getByAltText("A white room");
    await expect(photo).not.toHaveJSProperty("naturalWidth", 0);
  }

  for (const text of ["Studio with a garden", "Three nights from $210"]) {
    await expect(good.getByText(text)).toBeInViewport({ ratio: 1 });
    await expect(bad.getByText(text)).toBeInViewport({ ratio: 1 });
    // The gradient over a white photo is gray, and not as dark as no photo.
    const shaded = await readPixelsBehind(page, good.getByText(text));
    expect(Math.max(...shaded.flat())).toBeGreaterThan(30);
    expect(Math.max(...shaded.flat())).toBeLessThanOrEqual(LIGHTEST_GRAY);
    const bright = await readPixelsBehind(page, bad.getByText(text));
    expect(Math.min(...bright.flat())).toBeGreaterThan(250);
  }
});
