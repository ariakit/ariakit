import type { Locator } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

async function getTop(locator: Locator) {
  const box = await locator.boundingBox();
  return box ? Math.round(box.y) : Number.NaN;
}

async function getBottom(locator: Locator) {
  const box = await locator.boundingBox();
  return box ? Math.round(box.y + box.height) : Number.NaN;
}

withFramework(import.meta.dirname, async ({ query, test }) => {
  test("sticks the head to the top of its scroller in a shell", async ({
    page,
    q,
  }) => {
    const table = query(q.table("Reports"));
    const head = table.row().first();
    const firstReport = table.rowheader("Weekly orders");
    // At rest, the head sits right above the first row, not one shell header
    // height lower, over the rows.
    test.expect(await getBottom(head)).toBe(await getTop(firstReport));
    const headTop = await getTop(head);

    // The rows scroll inside the scroller, under the head.
    await firstReport.hover();
    await page.mouse.wheel(0, 120);
    await test.expect.poll(() => getTop(firstReport)).toBeLessThan(headTop);
    test.expect(await getTop(head)).toBe(headTop);
  });

  test("sticks the foot to the bottom of its scroller in a shell with a sticky footer", async ({
    page,
    q,
  }) => {
    const table = query(q.table("Reports"));
    const foot = table.row().last();
    const lastReport = table.rowheader("Store traffic");

    // At the end of the rows, the last report sits right above the foot, not
    // under a foot that is one shell footer height higher.
    await table.rowheader("Weekly orders").hover();
    await page.mouse.wheel(0, 2000);
    await test.expect
      .poll(async () => (await getTop(foot)) - (await getBottom(lastReport)))
      .toBe(0);
  });
});
