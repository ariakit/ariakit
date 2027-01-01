import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const checkbox = page.getByRole("checkbox", {
  name: "I agree to the terms and conditions",
});

test("starts unchecked and changes on a click on the box or its text", async () => {
  await expect.element(checkbox).not.toBeChecked();
  await checkbox.click();
  await expect.element(checkbox).toBeChecked();
  await expect.element(checkbox).toHaveAttribute("aria-checked", "true");
  await page.getByText("I agree to the terms and conditions").click();
  await expect.element(checkbox).not.toBeChecked();
  await expect.element(checkbox).toHaveAttribute("aria-checked", "false");
});

test("changes with the keyboard", async () => {
  await userEvent.tab();
  await expect.element(checkbox).toHaveFocus();
  await userEvent.keyboard(" ");
  await expect.element(checkbox).toBeChecked();
  await userEvent.keyboard(" ");
  await expect.element(checkbox).not.toBeChecked();
});
