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

  test("lets the page under the fading backdrop take the pointer from the first frame", async ({
    page,
    q,
  }) => {
    await q.button("TransitionBackdrop").click();
    await test.expect(q.button("Close")).toBeFocused();
    // A click can come before the first frame of the close paints, so the hit
    // test runs right after the close commits, in the same task.
    const target = await page.evaluate(async () => {
      // The Close button of the open dialog has focus.
      const close = document.activeElement;
      const transition = Array.from(document.querySelectorAll("button")).find(
        (button) => button.textContent === "Transition",
      );
      const dialog = close?.closest("[role=dialog]");
      if (!(close instanceof HTMLElement)) return null;
      if (!transition || !dialog) return null;
      // React commits the close in a microtask after the click. The observer
      // runs after that commit and its layout effects, before any frame.
      const closed = new Promise<void>((resolve) => {
        const observer = new MutationObserver(() => {
          observer.disconnect();
          resolve();
        });
        observer.observe(dialog, { attributeFilter: ["data-open"] });
      });
      close.click();
      await closed;
      const rect = transition.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      return document.elementFromPoint(x, y)?.textContent ?? null;
    });
    test.expect(target).toBe("Transition");
  });

  test("lets clicks reach the page after the fading backdrop gets another element", async ({
    page,
    q,
  }) => {
    await q.button("TransitionBackdropSwap").click();
    await test.expect(q.button("Close")).toBeFocused();
    // As above, the backdrop paints over the Close button.
    await q.button("Close").press("Enter");
    const closingDialog = q.dialog("TransitionBackdropSwap", {
      includeHidden: true,
    });
    await test.expect(closingDialog).not.toHaveAttribute("data-open");
    // The fixture replaces the backdrop with a section element 50ms after the
    // dialog starts to close. The section is hidden until then, since the
    // fixture also renders it while the dialog is closed.
    await test.expect(page.locator("section[data-backdrop]")).toBeVisible();
    // As above, click at once, so the browser decides which element gets it.
    await q.button("Transition").click({ force: true });
    await test.expect(closingDialog).toBeVisible();
    await test.expect(q.dialog("Transition")).toHaveAttribute("data-open");
  });

  // Ariakit hides a closed dialog when its exit transitions end, display
  // included. A display transition that started then kept the dialog on the
  // page, invisible, for another closing duration. A class, the
  // transition-behavior longhand, and the transition shorthand can each allow
  // the display transition. A style prop that mixes the shorthand with
  // longhands keeps its own values, so TransitionStyleMixed isn't here.
  for (const name of [
    "TransitionDiscrete",
    "TransitionDiscreteStyle",
    "TransitionStyle",
    "TransitionStyleUnset",
  ]) {
    test(`takes a dialog with a display transition off the page when Ariakit hides it (${name})`, async ({
      q,
    }) => {
      await q.button(name).click();
      const dialog = q.dialog(name);
      await test.expect(dialog).toHaveAttribute("data-enter");
      // Reads the display when the hidden attribute arrives, at the end of the
      // exit transition, before a display transition could end.
      const displayWhenHidden = dialog.evaluate(
        (element) =>
          new Promise<string>((resolve) => {
            const observer = new MutationObserver(() => {
              if (!element.hasAttribute("hidden")) return;
              observer.disconnect();
              resolve(getComputedStyle(element).display);
            });
            observer.observe(element, { attributeFilter: ["hidden"] });
          }),
      );
      // As above, the backdrop paints over the Close button.
      await q.button("Close").press("Enter");
      test.expect(await displayWhenHidden).toBe("none");
    });
  }
});
