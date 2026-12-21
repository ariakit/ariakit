import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

// The spotlight is a fade in the mask of the pseudo-element that paints the
// grid, and no locator reaches a pseudo-element.
function getSpotlight(section: Locator) {
  return getComputedStyle(section.element(), "::before").maskImage;
}

// Chrome leaves the position out of a centered radial gradient, so the first
// gradient has no " at " before its first comma.
const centered = /^radial-gradient\((?:(?! at )[^,])*,/;

function positioned(x: number, y: number) {
  return new RegExp(`^radial-gradient\\([^,]* at ${x}px ${y}px`);
}

test("moves the spotlight with the pointer", async () => {
  const section = page.getByRole("region", { name: "Built for every screen" });
  await expect.element(section).toBeVisible();
  expect(getSpotlight(section)).toMatch(centered);
  const box = getBox(section);

  await userEvent.pointer({ coords: { x: box.x + 100, y: box.y + 50 } });
  await expect.poll(() => getSpotlight(section)).toMatch(positioned(100, 50));
  await userEvent.pointer({ coords: { x: box.x + 200, y: box.y + 80 } });
  await expect.poll(() => getSpotlight(section)).toMatch(positioned(200, 80));
  // The top left corner of the page is outside the section.
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect.poll(() => getSpotlight(section)).toMatch(centered);
});
