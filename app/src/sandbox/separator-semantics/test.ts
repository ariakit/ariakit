import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("renders a horizontal separator", async () => {
  const separator = page.getByRole("separator");
  await expect.element(separator).toHaveProperty("tagName", "HR");
  await expect.element(separator).toHaveAttribute("role", "separator");
  await expect
    .element(separator)
    .toHaveAttribute("aria-orientation", "horizontal");
});
