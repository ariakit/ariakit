import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/6305
test("failed submit focuses the first invalid field in document order", async () => {
  await page.getByRole("button", { name: "Add company details" }).click();

  const company = page.getByRole("textbox", { name: "Company" });
  const email = page.getByRole("textbox", { name: "Email" });

  await page.getByRole("button", { name: "Sign up" }).click();

  await expect.element(company).toHaveAttribute("aria-invalid", "true");
  await expect.element(email).toHaveAttribute("aria-invalid", "true");
  await expect.element(company).toHaveFocus();
});
