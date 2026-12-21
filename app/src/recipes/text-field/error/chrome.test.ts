import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("reads the error before the hint and marks the field invalid", async () => {
  const field = page.getByRole("textbox", { name: "Email" });
  await expect.element(field).toHaveAttribute("aria-invalid", "true");
  await expect
    .element(field)
    .toHaveAccessibleDescription(
      "Enter an email address like marta@example.com. We send a confirmation link to this address.",
    );
});
