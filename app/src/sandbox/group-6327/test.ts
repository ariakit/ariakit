import { expect, test } from "vitest";
import { page } from "vitest/browser";

// See https://github.com/ariakit/ariakit/issues/6327
test("uses aria-label instead of GroupLabel for the group name", async () => {
  const group = page.getByRole("group", { name: "Audio playback settings" });
  await expect
    .element(group)
    .toHaveAttribute("aria-label", "Audio playback settings");
  await expect.element(group).not.toHaveAttribute("aria-labelledby");
});

test("preserves explicit aria-labelledby when aria-label is passed", async () => {
  const group = page.getByRole("group", { name: "Explicit playback settings" });
  await expect
    .element(group)
    .toHaveAttribute("aria-label", "Audio playback settings");
  await expect
    .element(group)
    .toHaveAttribute("aria-labelledby", "explicit-group-label");
});
