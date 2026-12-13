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

  // A changed transition shorthand would reset the longhand next to it, and
  // React would not set the longhand again, so the dialog must leave this mix
  // unchanged while hidden. The zero open duration makes Ariakit treat the
  // dialog as not animated after the first open, so the hidden render before
  // the first open is the one that covers the mix.
  test("keeps a transition longhand of the style prop each time the dialog opens", async ({
    q,
  }) => {
    const dialog = q.dialog("TransitionStyleMixed", { includeHidden: true });
    await q.button("TransitionStyleMixed").click();
    await test.expect(dialog).toHaveCSS("transition-duration", "0s");
    await q.button("Close").press("Enter");
    await test.expect(dialog).toHaveAttribute("hidden");
    await q.button("TransitionStyleMixed").click();
    await test.expect(dialog).toHaveAttribute("data-open");
    await test.expect(dialog).toHaveCSS("transition-duration", "0s");
  });
});
