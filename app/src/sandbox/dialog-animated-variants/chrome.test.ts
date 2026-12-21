import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test.each([
  "Transition",
  "TransitionBackdrop",
  "TransitionUnmount",
  "TransitionNoModal",
  "TransitionNoLeave",
  "Animation",
  "AnimationBackdrop",
  "AnimationUnmount",
  "AnimationNoModal",
  "AnimationLeave",
  "AnimationUnmountLeave",
])("%s", async (name) => {
  await page.getByRole("button", { name }).click();
  const dialog = page.getByRole("dialog", { name });
  await expect.element(dialog).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Close" }))
    .toHaveFocus();
  const element = dialog.element();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("button", { name })).toHaveFocus();

  if (
    !name.endsWith("NoLeave") &&
    (!name.startsWith("Animation") || name.endsWith("Leave"))
  ) {
    // The dialog becomes inert before its exit finishes. Follow the same
    // element through the exit, even after it leaves the accessibility tree.
    await expect.element(element).toHaveAttribute("data-leave");
    await expect.element(element).toBeVisible();
    await expect.element(element).not.toHaveAttribute("hidden");
  }

  if (name.includes("Unmount")) {
    await expect.element(element).not.toBeInTheDocument();
  } else {
    await expect.element(element).toHaveAttribute("hidden");
  }
  await expect.element(dialog).not.toBeInTheDocument();
});

// React compares style keys, so a transition key set to undefined conflicts
// with the transition-behavior longhand too, and React logs an error, which
// fails this test.
test("TransitionStyleUnset opens again", async () => {
  const transitionStyleUnsetButton = page.getByRole("button", {
    name: "TransitionStyleUnset",
  });
  const dialog = page.getByRole("dialog", { name: "TransitionStyleUnset" });

  await transitionStyleUnsetButton.click();
  await expect.element(dialog).toBeInTheDocument();
  await userEvent.keyboard("{Enter}");
  await expect.element(dialog).not.toBeInTheDocument();
  await transitionStyleUnsetButton.click();
  await expect
    .element(page.getByRole("button", { name: "Close" }))
    .toHaveFocus();
});

// A transition shorthand in the style prop sets its own transition-behavior, so
// the dialog must not add or remove that longhand when it hides.
test("keeps the transition in the style prop of a dialog that opens again", async () => {
  const transitionStyleButton = page.getByRole("button", {
    name: "TransitionStyle",
  });
  const closeButton = page.getByRole("button", { name: "Close" });

  const dialog = page.getByRole("dialog", {
    name: "TransitionStyle",
    includeHidden: true,
  });
  await transitionStyleButton.click();
  await expect
    .element(dialog)
    .toHaveStyle("transition-behavior: normal, allow-discrete");
  await expect.element(dialog).toBeVisible();
  await expect.element(closeButton).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(dialog).toHaveAttribute("hidden");
  await transitionStyleButton.click();
  await expect.element(dialog).toHaveAttribute("data-open");
  await expect.element(dialog).toBeVisible();
  await expect.element(closeButton).toHaveFocus();
  await expect
    .element(dialog)
    .toHaveStyle("transition-behavior: normal, allow-discrete");
});

// A changed transition shorthand would reset the longhand next to it, and React
// would not set the longhand again, so the dialog must leave this mix unchanged
// while hidden. The zero open duration makes Ariakit treat the dialog as not
// animated after the first open, so the hidden render before the first open is
// the one that covers the mix.
test("keeps a transition longhand of the style prop each time the dialog opens", async () => {
  const transitionStyleMixedButton = page.getByRole("button", {
    name: "TransitionStyleMixed",
  });
  const closeButton = page.getByRole("button", { name: "Close" });

  const dialog = page.getByRole("dialog", {
    name: "TransitionStyleMixed",
    includeHidden: true,
  });
  await transitionStyleMixedButton.click();
  await expect.element(dialog).toHaveStyle("transition-duration: 0s");
  await expect.element(dialog).toBeVisible();
  await expect.element(closeButton).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(dialog).toHaveAttribute("hidden");
  await transitionStyleMixedButton.click();
  await expect.element(dialog).toHaveAttribute("data-open");
  await expect.element(dialog).toBeVisible();
  await expect.element(closeButton).toHaveFocus();
  await expect.element(dialog).toHaveStyle("transition-duration: 0s");
});
