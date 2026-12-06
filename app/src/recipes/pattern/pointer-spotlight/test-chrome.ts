import type { Locator } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

// The spotlight is a fade in the mask of the pseudo-element that paints the
// grid, and no locator reaches a pseudo-element.
function getSpotlight(section: Locator) {
  return section.evaluate(
    (element) => getComputedStyle(element, "::before").maskImage,
  );
}

// Chrome leaves the position out of a centered radial gradient, so the first
// gradient has no " at " before its first comma.
const centered = /^radial-gradient\((?:(?! at )[^,])*,/;

function positioned(x: number, y: number) {
  return new RegExp(`^radial-gradient\\([^,]* at ${x}px ${y}px`);
}

withFramework(import.meta.dirname, async ({ test }) => {
  test("moves the spotlight with the pointer", async ({ page, q }) => {
    const section = q.region("Built for every screen");
    await test.expect(section).toBeVisible();
    test.expect(await getSpotlight(section)).toMatch(centered);
    const box = await section.boundingBox();
    test.expect(box).not.toBeNull();
    if (!box) return;
    await page.mouse.move(box.x + 100, box.y + 50);
    await test.expect
      .poll(() => getSpotlight(section))
      .toMatch(positioned(100, 50));
    await page.mouse.move(box.x + 200, box.y + 80);
    await test.expect
      .poll(() => getSpotlight(section))
      .toMatch(positioned(200, 80));
    // The top left corner of the page is outside the section.
    await page.mouse.move(0, 0);
    await test.expect.poll(() => getSpotlight(section)).toMatch(centered);
  });
});
