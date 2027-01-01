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

test("hides the error without moving the button", async () => {
  const terms = page.getByRole("checkbox", {
    name: "I agree to the terms of service",
  });
  const button = page.getByRole("button", { name: "Create account" });
  const { top } = button.element().getBoundingClientRect();
  await terms.click();
  await expect.element(terms).toHaveAttribute("aria-invalid", "false");
  await expect.element(terms).not.toHaveAccessibleDescription();
  await expect
    .element(page.getByText("Check the box to create your account."))
    .not.toBeVisible();
  expect(button.element().getBoundingClientRect().top).toBe(top);
});

test("keeps the button in place when the error takes two lines", async () => {
  const form = page.getByRole("form", { name: "Create your account" });
  // The width of the card on a screen of 320px.
  form.element().parentElement?.style.setProperty("width", "256px");
  const error = page.getByText("Check the box to create your account.");
  const { height } = error.element().getBoundingClientRect();
  const lineHeight = Number.parseFloat(
    getComputedStyle(error.element()).lineHeight,
  );
  expect(height).toBeGreaterThan(lineHeight * 1.5);
  const button = page.getByRole("button", { name: "Create account" });
  const { top } = button.element().getBoundingClientRect();
  const terms = page.getByRole("checkbox");
  await terms.click();
  await expect.element(terms).toHaveAttribute("aria-invalid", "false");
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
