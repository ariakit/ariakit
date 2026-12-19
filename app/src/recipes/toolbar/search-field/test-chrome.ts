import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("moves the caret in the field and leaves it at the ends", async ({
    page,
    q,
  }) => {
    const field = q.searchbox("Search issues");
    await field.click();
    await page.keyboard.type("float");
    await test.expect(q.listitem()).toHaveText(/Add a floating surface/);
    await page.keyboard.press("ArrowLeft");
    await test.expect(field).toBeFocused();
    await test.expect
      .poll(() =>
        field.evaluate((node) =>
          "selectionStart" in node ? node.selectionStart : null,
        ),
      )
      .toBe(4);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await test.expect(q.button("Status")).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await test.expect(field).toBeFocused();
  });
});
