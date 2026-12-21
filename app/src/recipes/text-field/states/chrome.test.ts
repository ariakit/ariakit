import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("names and describes the field in each state", async () => {
  await expect
    .element(page.getByRole("textbox", { name: "Username" }))
    .not.toHaveAccessibleDescription();
  await expect
    .element(page.getByRole("textbox", { name: "Display name" }))
    .toHaveAccessibleDescription("Shown on your profile.");
  await expect
    .element(page.getByRole("textbox", { name: "Email" }))
    .toHaveAccessibleDescription("Enter an email address. Used to sign in.");
  await expect
    .element(page.getByRole("textbox", { name: "Email" }))
    .toHaveAttribute("aria-invalid", "true");
  await expect
    .element(page.getByRole("textbox", { name: "Workspace" }))
    .toBeDisabled();
  await expect
    .element(page.getByRole("textbox", { name: "Workspace" }))
    .toHaveAccessibleDescription("Only owners can rename it.");
});
