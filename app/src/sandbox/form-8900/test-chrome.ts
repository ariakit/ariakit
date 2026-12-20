import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // https://github.com/ariakit/ariakit/issues/8900
  test("does not submit a rejected email when a blur check overlaps the submission", async ({
    page,
    q,
  }) => {
    await q.textbox("Email").click();
    await page.keyboard.press("Enter");

    await test
      .expect(q.text(/^Sent:/))
      .toHaveText("Sent: none | Succeeded: 0 | Failed: 1");
    // The check on blur can clear the error and show it again with its reply.
    await test.expect(q.text("Enter a valid email")).toBeVisible();
  });
});
