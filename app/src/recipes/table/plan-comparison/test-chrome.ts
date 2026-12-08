import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ query, test }) => {
  test("shows one plan at a time in a narrow page", async ({ page, q }) => {
    const table = query(q.table("Compare plans"));
    const business = table.columnheader(/^Business/);
    const free = table.columnheader(/^Free/);
    await page.setViewportSize({ width: 1280, height: 800 });
    await test.expect(q.radiogroup("Plan")).toBeHidden();
    await test.expect(free).toBeVisible();
    await test.expect(business).toBeVisible();

    // Below a 48rem table width, the radio group picks the plan column.
    await page.setViewportSize({ width: 480, height: 800 });
    await test.expect(q.radio("Business")).toBeChecked();
    await test.expect(business).toBeVisible();
    await test.expect(free).toBeHidden();

    await q.radio("Free").click();
    await test.expect(free).toBeVisible();
    await test.expect(business).toBeHidden();
  });
});
