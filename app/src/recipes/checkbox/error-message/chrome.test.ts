import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("marks the checkbox as invalid and describes it with the error", async () => {
  const terms = page.getByRole("checkbox", {
    name: "I agree to the terms of service",
  });
  await expect.element(terms).toBeRequired();
  await expect.element(terms).not.toBeChecked();
  await expect.element(terms).toHaveAttribute("aria-invalid", "true");
  await expect
    .element(terms)
    .toHaveAccessibleDescription("Check the box to create your account.");
});
