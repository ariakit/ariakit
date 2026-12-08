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
  test("keeps the head of the table below the main header when the page scrolls", async ({
    page,
    q,
  }) => {
    // A short page, so the issues scroll under the main header.
    await page.setViewportSize({ width: 1024, height: 480 });
    const table = query(q.table("Active issues"));
    const head = table.row().first();
    const firstIssue = table.rowheader(/^Checkout fails/);
    // At rest, the head sits right above the first group, not pushed over it.
    test.expect(await getBottom(head)).toBe(await getTop(table.row().nth(1)));
    const headTop = await getTop(head);

    await firstIssue.hover();
    await page.mouse.wheel(0, 400);
    // The first issue scrolls above the head, which stays right below the main
    // header instead of under the header or out of view.
    await test.expect
      .poll(async () => headTop - (await getTop(firstIssue)))
      .toBeGreaterThan(0);
    test.expect(await getTop(head)).toBe(headTop);
  });
});
