import type { Locator } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

async function getTop(locator: Locator) {
  const box = await locator.boundingBox();
  return box ? Math.round(box.y) : Number.NaN;
}

withFramework(import.meta.dirname, async ({ query, test }) => {
  test("keeps the head and the totals in place when the rows scroll", async ({
    page,
    q,
  }) => {
    const table = query(q.table(/^Revenue by region/));
    const head = table.row().first();
    const totals = table.row().last();
    const firstRegion = table.rowheader("North America");
    const headTop = await getTop(head);
    const totalsTop = await getTop(totals);
    const firstRegionTop = await getTop(firstRegion);

    // The scroller has a maximum height, so the rows scroll inside it.
    await firstRegion.hover();
    await page.mouse.wheel(0, 120);
    await test.expect
      .poll(() => getTop(firstRegion))
      .toBeLessThan(firstRegionTop);
    test.expect(await getTop(head)).toBe(headTop);
    test.expect(await getTop(totals)).toBe(totalsTop);
  });
});
