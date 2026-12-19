import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("moves the focus back to the list after an action", async ({
    page,
    q,
  }) => {
    await q.checkbox("Release notes.md").focus();
    // The bar comes after the list in the Tab order.
    await page.keyboard.press("Tab");
    await test.expect(q.button("Archive")).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await test.expect(q.button("Clear selection")).toBeFocused();
    await page.keyboard.press("Enter");
    await test.expect(q.toolbar("Selected files")).toHaveCount(0);
    await test.expect(q.checkbox("Budget 2027.xlsx")).toBeFocused();
    await q.checkbox("Roadmap.key").check();
    await q.button("Delete").click();
    await test.expect(q.status()).toHaveText("1 file deleted.");
    await test.expect(q.checkbox("Roadmap.key")).toHaveCount(0);
    await test.expect(q.checkbox("Budget 2027.xlsx")).toBeFocused();
  });
});
