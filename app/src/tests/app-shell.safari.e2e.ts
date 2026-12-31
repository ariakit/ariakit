import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";

// In Safari, a clip on one axis around a sticky bar makes it shake as the page
// scrolls. The WebKit build of Playwright paints it correctly, so a screenshot
// can't show the problem.
// https://bugs.webkit.org/show_bug.cgi?id=320439
test("clips no axis alone around the sticky bar", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoAndSettle(page, "/react/recipes/table/");
  const clips = await page
    .getByRole("button", { name: "Menu, Table" })
    .evaluate((element) => {
      const clips: string[] = [];
      let parent = element.closest("header");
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
