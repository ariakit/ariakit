import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test.use({ javaScriptEnabled: false });

  test("keeps native items tabbable with undefined and null active IDs", async ({
    page,
  }) => {
    await page.keyboard.press("Tab");
    await test
      .expect(page.getByRole("button", { name: "Undo", exact: true }))
      .toBeFocused();

    await page.keyboard.press("Tab");
    await test
      .expect(page.getByRole("button", { name: "Bold", exact: true }))
      .toBeFocused();

    await page.keyboard.press("Tab");
    await test
      .expect(page.getByRole("button", { name: "Italic", exact: true }))
      .toBeFocused();

    await page.keyboard.press("Tab");
    await test
      .expect(page.getByRole("button", { name: "Underline", exact: true }))
      .toBeFocused();
  });
});
