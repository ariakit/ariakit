import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("lets clicks reach the page while the backdrop fades out", async ({
    q,
  }) => {
    await q.button("TransitionBackdrop").click();
    await test.expect(q.button("Close")).toBeFocused();
    // The fixed backdrop paints over the dialog, which has no position in this
    // fixture, so a click on the Close button would hit the backdrop.
    await q.button("Close").press("Enter");
    // The closing dialog is inert, so it's matched only with hidden elements.
    const closingDialog = q.dialog("TransitionBackdrop", {
      includeHidden: true,
    });
    await test.expect(closingDialog).not.toHaveAttribute("data-open");
    // Playwright waits until no element covers the target, which would let the
    // backdrop finish its exit animation first. The force option clicks at
    // once, so the browser decides which element gets the click.
    await q.button("Transition").click({ force: true });
    // The backdrop leaves with the dialog, so a dialog that's still painted
    // shows that the backdrop covered the page when the click happened.
    await test.expect(closingDialog).toBeVisible();
    await test.expect(q.dialog("Transition")).toHaveAttribute("data-open");
  });
});
