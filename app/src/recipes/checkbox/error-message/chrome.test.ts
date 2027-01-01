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

test("removes the error without moving the button", async () => {
  const terms = page.getByRole("checkbox", {
    name: "I agree to the terms of service",
  });
  const button = page.getByRole("button", { name: "Create account" });
  const { top } = button.element().getBoundingClientRect();
  await terms.click();
  await expect.element(terms).not.toHaveAttribute("aria-invalid");
  await expect.element(terms).not.toHaveAccessibleDescription();
  expect(button.element().getBoundingClientRect().top).toBe(top);
});

test("moves the focus to the checkbox when the form can't be sent", async () => {
  await page.getByRole("button", { name: "Create account" }).click();
  await expect
    .element(
      page.getByRole("checkbox", { name: "I agree to the terms of service" }),
    )
    .toHaveFocus();
});
