import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // https://github.com/ariakit/ariakit/issues/8900
  test("blurring on Enter never sends a rejected email", async ({ q }) => {
    const email = q.textbox("Email");
    await email.click();
    await email.press("Enter");
    await test.expect(q.text("Missing @")).toBeVisible();
    await test
      .expect(q.status())
      .toHaveText("Sent: nothing · Failed: 1 · Succeeded: 0");
  });
});
