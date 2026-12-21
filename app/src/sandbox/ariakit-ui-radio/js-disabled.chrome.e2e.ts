import { withFramework } from "#app/test-utils/preview.ts";

// Without JavaScript, the page keeps the server markup.
withFramework(import.meta.dirname, async ({ test }) => {
  test.use({ javaScriptEnabled: false });

  test("names a field by its label and describes it by its description before hydration", async ({
    page,
  }) => {
    const radio = page
      .getByRole("article", { name: "Descriptions", exact: true })
      .getByRole("radio", { name: "Hobby", exact: true });
    await test
      .expect(radio)
      .toHaveAccessibleDescription("For side projects and experiments");
  });

  test("names a card by its label and describes it by its description before hydration", async ({
    page,
  }) => {
    const radio = page
      .getByRole("article", { name: "Cards", exact: true })
      .getByRole("radio", { name: "Hobby", exact: true });
    await test
      .expect(radio)
      .toHaveAccessibleDescription("For side projects and experiments");
  });
});
