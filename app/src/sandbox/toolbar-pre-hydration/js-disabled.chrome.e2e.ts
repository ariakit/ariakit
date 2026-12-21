import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test.use({ javaScriptEnabled: false });

  test("keeps native items tabbable with undefined and null active IDs", async ({
    page,
  }) => {
    await page.keyboard.press("Tab");
    await test.expect(page.getByRole("button", { name: "Undo" })).toBeFocused();

    await page.keyboard.press("Tab");
    await test.expect(page.getByRole("button", { name: "Bold" })).toBeFocused();

    await page.keyboard.press("Tab");
    await test
      .expect(page.getByRole("button", { name: "Italic" }))
      .toBeFocused();

    await page.keyboard.press("Tab");
    await test
      .expect(page.getByRole("button", { name: "Underline" }))
      .toBeFocused();
  });
});
