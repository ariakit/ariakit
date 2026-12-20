import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

// https://github.com/ariakit/ariakit/issues/7099
// Nothing here is a composite, so this pins the modality rule on a plain
// Focusable rather than on composite navigation.
test("shows focus-visible on a modified navigation key", async () => {
  const button = page.getByRole("button", { name: "Button" });

  await button.click();
  await expect.element(button).toHaveFocus();
  // data-focus-visible is applied from a queued callback a frame later, so
  // cross those frames before asserting it never arrives.
  await flushFrames();
  await expect.element(button).not.toHaveAttribute("data-focus-visible");

  await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");

  await expect.element(button).toHaveAttribute("data-focus-visible", "true");
});
