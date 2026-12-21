import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // https://github.com/ariakit/ariakit/pull/6795#discussion_r3623740406
  test("preserves the input label metadata after hydration", async ({
    page,
  }) => {
    await page
      .getByRole("combobox", { name: "Favorite fruits", exact: true })
      .click();
    await page.getByRole("option", { name: "Apple", exact: true }).click();

    const labels = await page
      .getByRole("combobox", { name: "Favorite fruits", exact: true })
      .evaluate((element) => {
        const input = element as HTMLInputElement;
        return Array.from(input.labels ?? [], (label) =>
          label.textContent?.trim(),
        );
      });

    test.expect(labels).toEqual(["Favorite fruits"]);
  });
});
