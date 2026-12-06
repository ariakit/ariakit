import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ query, test }) => {
  test("renders a warning with its title in the text column", async ({ q }) => {
    const note = q.note();
    await test.expect(query(note).text("Warning")).toBeVisible();
    await test.expect(note).toHaveText(/Don't commit the \.env file\./);
    await test
      .expect(
        note.locator("svg").locator("xpath=ancestor::*[@aria-hidden='true']"),
      )
      .toHaveCount(1);
  });
});
