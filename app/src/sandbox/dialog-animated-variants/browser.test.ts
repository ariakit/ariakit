import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";

// Ariakit hides a closed dialog with a timer that lasts as long as its exit
// transition. Make the exit longer than the test, so the dialog can't leave
// before a slow click. Fake timers can't hold the exit, since Vitest advances
// them while a click is pending.
function holdExit(dialog: Locator) {
  dialog.element().style.transitionDuration = "60s";
}

test("lets clicks reach the page while the backdrop fades out", async () => {
  const closeButton = page.getByRole("button", { name: "Close" });

  await page.getByRole("button", { name: "TransitionBackdrop" }).click();
  await expect.element(closeButton).toHaveFocus();
  holdExit(page.getByRole("dialog", { name: "TransitionBackdrop" }));
  // The fixed backdrop paints over the dialog, which has no position in this
  // fixture, so a click on the Close button would hit the backdrop.
  closeButton.element().focus();
  await userEvent.keyboard("{Enter}");
  // The closing dialog is inert, so it's matched only with hidden elements.
  const closingDialog = page.getByRole("dialog", {
    name: "TransitionBackdrop",
    includeHidden: true,
  });
  await expect.element(closingDialog).not.toHaveAttribute("data-open");
  // Playwright waits until no element covers the target, which would let the
  // backdrop finish its exit animation first. The force option clicks at once,
  // so the browser decides which element gets the click.
  await page.getByRole("button", { name: "Transition" }).click({ force: true });
  // The backdrop leaves with the dialog, so a dialog that isn't hidden shows
  // that the backdrop covered the page when the click happened.
  await expect.element(closingDialog).not.toHaveAttribute("hidden");
  await expect
    .element(page.getByRole("dialog", { name: "Transition" }))
    .toHaveAttribute("data-open");
});

test("lets the page under the fading backdrop take the pointer from the first frame", async () => {
  await page.getByRole("button", { name: "TransitionBackdrop" }).click();
  await expect
    .element(page.getByRole("button", { name: "Close" }))
    .toHaveFocus();
  // A click can come before the first frame of the close paints, so the hit
  // test runs right after the close commits, in the same task. The Close button
  // of the open dialog has focus.
  const close = document.activeElement;
  const transition = Array.from(document.querySelectorAll("button")).find(
    (button) => button.textContent === "Transition",
  );
  const dialog = close?.closest("[role=dialog]");
  if (!(close instanceof HTMLElement) || !transition || !dialog)
    throw new Error("Missing dialog controls.");
  // React commits the close in a microtask after the click. The observer runs
  // after that commit and its layout effects, before any frame.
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
  expect(document.elementFromPoint(x, y)).toBe(transition);
});

test("lets clicks reach the page after the fading backdrop gets another element", async () => {
  const closeButton = page.getByRole("button", { name: "Close" });

  await page.getByRole("button", { name: "TransitionBackdropSwap" }).click();
  await expect.element(closeButton).toHaveFocus();
  holdExit(page.getByRole("dialog", { name: "TransitionBackdropSwap" }));
  // As above, the backdrop paints over the Close button.
  closeButton.element().focus();
  await userEvent.keyboard("{Enter}");
  const closingDialog = page.getByRole("dialog", {
    name: "TransitionBackdropSwap",
    includeHidden: true,
  });
  await expect.element(closingDialog).not.toHaveAttribute("data-open");
  // The fixture replaces the backdrop with a section element 50ms after the
  // dialog starts to close. The section is hidden until then, since the fixture
  // also renders it while the dialog is closed.
  await expect.element(page.getByCss("section[data-backdrop]")).toBeVisible();
  // As above, click at once, so the browser decides which element gets it.
  await page.getByRole("button", { name: "Transition" }).click({ force: true });
  await expect.element(closingDialog).not.toHaveAttribute("hidden");
  await expect
    .element(page.getByRole("dialog", { name: "Transition" }))
    .toHaveAttribute("data-open");
});

// Ariakit hides a closed dialog when its exit transitions end, display
// included. A display transition that started then kept the dialog on the page,
// invisible, for another closing duration. A class, the transition-behavior
// longhand, and the transition shorthand can each allow the display transition.
// A style prop that mixes the shorthand with longhands keeps its own values, so
// TransitionStyleMixed isn't here.
for (const name of [
  "TransitionDiscrete",
  "TransitionDiscreteStyle",
  "TransitionStyle",
  "TransitionStyleUnset",
]) {
  test(`takes a dialog with a display transition off the page when Ariakit hides it (${name})`, async () => {
    await page.getByRole("button", { name }).click();
    const dialog = page.getByRole("dialog", { name });
    await expect.element(dialog).toHaveAttribute("data-enter");
    // Reads the display when the hidden attribute arrives, at the end of the
    // exit transition, before a display transition could end.
    const element = dialog.element();
    const displayWhenHidden = new Promise<string>((resolve) => {
      const observer = new MutationObserver(() => {
        if (!element.hasAttribute("hidden")) return;
        observer.disconnect();
        resolve(getComputedStyle(element).display);
      });
      observer.observe(element, { attributeFilter: ["hidden"] });
    });
    // As above, the backdrop paints over the Close button.
    page.getByRole("button", { name: "Close" }).element().focus();
    await userEvent.keyboard("{Enter}");
    expect(await displayWhenHidden).toBe("none");
  });
}
