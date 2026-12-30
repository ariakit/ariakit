import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("focuses the email field after an empty submission", async () => {
  const email = page.getByRole("textbox", { name: "Guest email" });
  await page.getByRole("button", { name: "Add guest" }).click();
  await expect.element(email).toHaveFocus();
  await expect.element(email).toHaveAttribute("aria-invalid", "true");
  await expect.element(email).toHaveAccessibleDescription(/\S/);
});

test("accepts a corrected address and clears the field", async () => {
  const email = page.getByRole("textbox", { name: "Guest email" });
  const errors = page.getByRole("alert").filter({ hasText: /\S/ });
  await email.fill("guest");
  await userEvent.keyboard("{Enter}");
  await expect.element(errors).toBeVisible();

  await email.fill("guest@example.com");
  await expect.element(errors).toHaveLength(0);
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Added guest@example.com");
  await expect.element(email).toHaveValue("");
});
