import { withFramework } from "#app/test-utils/preview.ts";

// Without JavaScript, the page keeps the server markup.
withFramework(import.meta.dirname, async ({ test }) => {
  test.use({ javaScriptEnabled: false });

  test("names a link by its label and describes it by its count before hydration", async ({
    page,
  }) => {
    const nav = page.getByRole("navigation", { name: "Site", exact: true });
    const link = nav.getByRole("link", { name: /^Combobox/ });
    await test.expect(link).toHaveAccessibleName("Combobox");
    await test.expect(link).toHaveAccessibleDescription("12 examples");
  });
});
