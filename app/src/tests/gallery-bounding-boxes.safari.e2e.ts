import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";

// In Safari, a clip on one axis around the sticky header and the top ruler
// hides their bottom lines and makes them shake as the page scrolls. The WebKit
// build of Playwright paints them correctly, so a screenshot can't show the
// problem.
// https://bugs.webkit.org/show_bug.cgi?id=320439
test("clips no axis alone around the sticky bars", async ({ page }) => {
  await gotoAndSettle(page, "/react/recipes/table/");
  await expect(page.locator("[data-tile-bounding-boxes]")).toHaveCount(1);
  const clips = await page
    .locator('[data-app-ruler="top"]')
    .evaluate((element) => {
      const clips: string[] = [];
      let parent = element.parentElement;
      while (parent) {
        const { overflowX, overflowY } = getComputedStyle(parent);
        if ((overflowX === "clip") !== (overflowY === "clip")) {
          clips.push(`${parent.localName}: ${overflowX} ${overflowY}`);
        }
        parent = parent.parentElement;
      }
      return clips;
    });
  expect(clips).toEqual([]);
});
