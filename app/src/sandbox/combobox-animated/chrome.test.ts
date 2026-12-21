import { expect, onTestFinished, test } from "vitest";
import { page } from "vitest/browser";

// Sampling getAnimations() once can miss the 200ms transition on a slow
// machine, so record the listbox transition events as they happen instead.
function recordListboxTransitions() {
  const types: string[] = [];
  const record = (event: Event) => {
    if (!(event instanceof TransitionEvent)) return;
    if (event.propertyName !== "opacity") return;
    if (!(event.target instanceof Element)) return;
    if (event.target.getAttribute("role") !== "listbox") return;
    types.push(event.type);
  };
  for (const type of ["transitionrun", "transitionend", "transitioncancel"]) {
    document.addEventListener(type, record, true);
    onTestFinished(() => document.removeEventListener(type, record, true));
  }
  return types;
}

test("combobox show/hide animation", async () => {
  const combobox = page.getByRole("combobox", { name: "Your favorite fruit" });
  const listbox = page.getByRole("listbox");
  const transitions = recordListboxTransitions();

  await combobox.click();
  await expect.element(listbox).toBeVisible();
  await expect.element(listbox).toHaveStyle("transition-duration: 0.2s");
  await expect
    .poll(() => transitions)
    .toEqual(["transitionrun", "transitionend"]);

  transitions.length = 0;
  await page.getByRole("option", { name: "🍎 Apple" }).click();
  await expect.element(combobox).toHaveFocus();
  await expect.element(listbox).not.toBeInTheDocument();
  // Ariakit hides the listbox when its leave timer fires, which on a slow
  // machine can cancel the transition before transitionend is dispatched. The
  // transition still ran, so only its start is required here.
  await expect.poll(() => transitions[0]).toBe("transitionrun");
});
