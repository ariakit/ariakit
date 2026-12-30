import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("shows and hides the password with the same button", async () => {
  await expect
    .element(page.getByLabelText("Password"))
    .toHaveAttribute("type", "password");
  await expect
    .element(page.getByRole("button", { name: "Show password" }))
    .toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect
    .element(page.getByRole("button", { name: "Show password" }))
    .toHaveAttribute("aria-pressed", "true");
  await expect
    .element(page.getByLabelText("Password"))
    .toHaveAttribute("type", "text");
  await expect
    .element(page.getByLabelText("Password"))
    .toHaveValue("correct horse battery");
  await expect
    .element(page.getByLabelText("Password"))
    .toHaveAccessibleDescription("Use at least 12 characters.");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect
    .element(page.getByLabelText("Password"))
    .toHaveAttribute("type", "password");
});
