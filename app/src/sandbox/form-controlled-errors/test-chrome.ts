import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("autosave does not submit a username whose error is already visible", async ({
    page,
    q,
  }) => {
    await q.textbox("Username").click();
    await page.keyboard.type("marta");
    await test.expect(q.text("Username is taken")).toBeVisible();

    await test
      .expect(q.text(/^Saved username:/))
      .toHaveText("Saved username: none | Succeeded: 0 | Failed: 1");
    await test.expect(q.text("Username is taken")).toBeVisible();
  });
});
