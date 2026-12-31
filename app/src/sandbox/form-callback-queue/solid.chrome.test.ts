import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("runs each field validator once after remounting the email", async () => {
  const email = page.getByRole("textbox", { name: "Email" });
  await page.getByRole("button", { name: "Hide email" }).click();
  await expect.element(email).not.toBeInTheDocument();
  await page.getByRole("button", { name: "Show email" }).click();
  await email.click();
  const input = email.element();
  if (!(input instanceof HTMLInputElement)) {
    throw new Error("Missing email");
  }
  await userEvent.tab();
  await expect
    .element(page.getByRole("alert").filter({ hasText: "Field" }))
    .toHaveTextContent(
      `${input.validationMessage} - Field 1 - Field 2 - Abstract Form - Form`,
    );
});
