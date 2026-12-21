import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("describes each colored field with its text", async () => {
  await expect
    .element(page.getByRole("textbox", { name: "Username" }))
    .toHaveAccessibleDescription("The name is available.");
  await expect
    .element(page.getByRole("textbox", { name: "Recipient" }))
    .toHaveAccessibleDescription("This address is outside your team.");
  await expect
    .element(page.getByRole("textbox", { name: "Shipping address" }))
    .toHaveAccessibleDescription("Filled from your last order.");
});

test("reads the error panel before the hint and marks the field invalid", async () => {
  const field = page.getByRole("textbox", { name: "Email" });
  await expect.element(field).toHaveAttribute("aria-invalid", "true");
  await expect
    .element(field)
    .toHaveAccessibleDescription(
      "Another account uses this address. Sign in or use a different address. We send a confirmation link to this address.",
    );
  await expect
    .element(page.getByRole("link", { name: "Sign in" }))
    .toHaveAttribute("href", "#sign-in");
});
