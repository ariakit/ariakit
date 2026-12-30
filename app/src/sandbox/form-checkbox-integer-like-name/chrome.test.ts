import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("check checkbox with integer-like name on click", async () => {
  await expect
    .element(page.getByRole("checkbox", { name: "123" }))
    .toBeChecked();
  await page.getByRole("checkbox", { name: "123" }).click();
  await expect
    .element(page.getByRole("checkbox", { name: "123" }))
    .not.toBeChecked();
});

test("check checkbox with non integer-like name on click", async () => {
  await expect
    .element(page.getByRole("checkbox", { name: "safe" }))
    .toBeChecked();
  await page.getByRole("checkbox", { name: "safe" }).click();
  await expect
    .element(page.getByRole("checkbox", { name: "safe" }))
    .not.toBeChecked();
});
