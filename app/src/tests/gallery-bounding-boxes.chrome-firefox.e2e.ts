import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";

// The squares take their place past the edge of the screen before they stick
// inside it, and that place must not let the page scroll sideways. Chrome and
// Firefox count it for different reasons, so the test runs in both.
for (const width of [390, 1100]) {
  test(`keeps the page from scrolling sideways at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await gotoAndSettle(page, "/react/recipes/pattern/");
    // The client width leaves out a vertical scrollbar that takes room, so the
    // page scrolls sideways only when its content is wider than that.
    const overflow = await page
      .locator("html")
      .evaluate((element) => element.scrollWidth - element.clientWidth);
    expect(overflow).toBe(0);
  });
}
