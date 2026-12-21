import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("loads a lazy file from the JSON file of the build", async ({
    page,
  }) => {
    await page
      .getByRole("button", { name: "Load counter.css", exact: true })
      .click();
    await test
      .expect(page.getByRole("figure", { name: "counter.css", exact: true }))
      .toContainText("gap: 0.5rem;");
    await test
      .expect(
        page.getByRole("button", { name: "Load counter.css", exact: true }),
      )
      .toHaveCount(0);
  });
});
