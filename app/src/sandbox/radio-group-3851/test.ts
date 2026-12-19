import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/3851
test("disabled prop disables the group and radios", async () => {
  await expect
    .element(page.getByRole("radiogroup", { name: "Fruits" }))
    .toHaveAttribute("aria-disabled", "true");
  await expect
    .element(page.getByRole("radio", { name: "Apple" }))
    .toBeDisabled();
  await expect
    .element(page.getByRole("radio", { name: "Orange" }))
    .toBeDisabled();
  await expect
    .element(page.getByRole("radio", { name: "Watermelon" }))
    .toBeDisabled();
  await expect
    .element(page.getByRole("radio", { name: "Banana" }))
    .toHaveAttribute("aria-disabled", "true");
});
