import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

function getTop(locator: Locator) {
  const box = getBox(locator);
  return Math.round(box.y);
}

test("keeps the head and the totals in place when the rows scroll", async () => {
  const table = page.getByRole("table", { name: /^Revenue by region/ });
  const head = table.getByRole("row").first();
  const totals = table.getByRole("row").last();
  const firstRegion = table.getByRole("rowheader", { name: "North America" });
  const headTop = getTop(head);
  const totalsTop = getTop(totals);
  const firstRegionTop = getTop(firstRegion);

  // The scroller has a maximum height, so the rows scroll inside it.
  await firstRegion.wheel({ delta: { y: 120 } });
  await expect.poll(() => getTop(firstRegion)).toBeLessThan(firstRegionTop);
  expect(getTop(head)).toBe(headTop);
  expect(getTop(totals)).toBe(totalsTop);
});
