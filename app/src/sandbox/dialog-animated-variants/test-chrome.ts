import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // A transition shorthand in the style prop sets its own transition-behavior,
  // so the dialog must not add or remove that longhand when it hides.
  test("keeps the transition in the style prop of a dialog that opens again", async ({
    q,
  }) => {
    const dialog = q.dialog("TransitionStyle", { includeHidden: true });
    await q.button("TransitionStyle").click();
    await test
      .expect(dialog)
      .toHaveCSS("transition-behavior", "normal, allow-discrete");
    await q.button("Close").press("Enter");
    await test.expect(dialog).toHaveAttribute("hidden");
    await q.button("TransitionStyle").click();
    await test.expect(dialog).toHaveAttribute("data-open");
    await test
      .expect(dialog)
      .toHaveCSS("transition-behavior", "normal, allow-discrete");
  });
});
