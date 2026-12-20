import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("renders an unlabeled group with native buttons", async () => {
  const group = page.getByRole("group");
  await expect.element(group).toBeVisible();
  await expect.element(group).not.toHaveAttribute("aria-label");
  await expect.element(group).not.toHaveAttribute("aria-labelledby");
  await expect
    .element(page.getByRole("button", { name: "Bold" }))
    .toHaveAttribute("type", "button");
  await expect
    .element(page.getByRole("button", { name: "Italic" }))
    .toHaveAttribute("type", "button");
  await expect
    .element(page.getByRole("button", { name: "Underline" }))
    .toHaveAttribute("type", "button");
});
