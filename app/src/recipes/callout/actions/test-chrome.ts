import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ query, test }) => {
  test("runs an action from the buttons in the callout", async ({ q }) => {
    const note = query(q.note());
    await test.expect(note.button("Add payment method")).toBeVisible();
    await note.button("Remind me tomorrow").click();
    await test.expect(q.status()).toHaveText("We'll remind you tomorrow.");
  });
});
