import { click, press, q, sleep } from "@ariakit/test";
import { expect, test } from "vitest";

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
  await click(q.button(name));
  // Wait for opacity to be greater than 0, otherwise toBeVisible() will fail.
  await sleep(16);
  const dialog = q.dialog(name);
  expect(dialog).toBeVisible();
  expect(q.button("Close")).toHaveFocus();
  await press.Enter();
  expect(q.button(name)).toHaveFocus();
  await sleep(50);

  if (
    !name.endsWith("NoLeave") &&
    (!name.startsWith("Animation") || name.endsWith("Leave"))
  ) {
    // While it closes, the dialog disables its own tree with `inert`, so it's
    // matched only by the `hidden` query variant. It's still visually leaving,
    // which the following assertions verify.
    expect(q.dialog.hidden(name)).toBeInTheDocument();
    expect(q.dialog.hidden(name)).not.toHaveAttribute("hidden");
    expect(q.dialog.hidden(name)).not.toHaveStyle("display: none");
  }

  await expect.poll(q.dialog.maybe.lazy(name)).not.toBeInTheDocument();
});

// A transition shorthand in the style prop sets its own transition-behavior.
// React logs an error, which fails this test, when the dialog adds or removes
// that longhand next to the shorthand.
test("TransitionStyle opens again", async () => {
  await click(q.button("TransitionStyle"));
  expect(q.dialog("TransitionStyle")).toBeVisible();
  await press.Enter();
  await expect
    .poll(q.dialog.maybe.lazy("TransitionStyle"))
    .not.toBeInTheDocument();
  await click(q.button("TransitionStyle"));
  expect(q.dialog("TransitionStyle")).toBeVisible();
  expect(q.button("Close")).toHaveFocus();
});

// React compares style keys, so a transition key set to undefined conflicts
// with the transition-behavior longhand too, and React logs an error, which
// fails this test.
test("TransitionStyleUnset opens again", async () => {
  await click(q.button("TransitionStyleUnset"));
  expect(q.dialog("TransitionStyleUnset")).toBeInTheDocument();
  await press.Enter();
  await expect
    .poll(q.dialog.maybe.lazy("TransitionStyleUnset"))
    .not.toBeInTheDocument();
  await click(q.button("TransitionStyleUnset"));
  expect(q.button("Close")).toHaveFocus();
});

// React logs an error, which fails this test, when the dialog changes the
// transition shorthand but not the longhands that the style prop sets next to
// it.
test("TransitionStyleMixed opens again", async () => {
  await click(q.button("TransitionStyleMixed"));
  expect(q.dialog("TransitionStyleMixed")).toBeVisible();
  await press.Enter();
  await expect
    .poll(q.dialog.maybe.lazy("TransitionStyleMixed"))
    .not.toBeInTheDocument();
  await click(q.button("TransitionStyleMixed"));
  expect(q.button("Close")).toHaveFocus();
});
