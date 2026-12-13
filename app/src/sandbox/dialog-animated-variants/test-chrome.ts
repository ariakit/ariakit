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

  // The transition shorthand resets its longhands while the dialog is hidden,
  // also before the first open, so the dialog must set the longhand of the
  // style prop again each time it opens.
  test("keeps a transition longhand of the style prop each time the dialog opens", async ({
    q,
  }) => {
    const dialog = q.dialog("TransitionStyleMixed", { includeHidden: true });
    await q.button("TransitionStyleMixed").click();
    await test.expect(dialog).toHaveCSS("transition-duration", "0.5s");
    await q.button("Close").press("Enter");
    await test.expect(dialog).toHaveAttribute("hidden");
    await q.button("TransitionStyleMixed").click();
    await test.expect(dialog).toHaveAttribute("data-open");
    await test.expect(dialog).toHaveCSS("transition-duration", "0.5s");
  });
});
