import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/4567
test("exposes and updates the ComboboxItem selected state", async () => {
  await page.getByRole("combobox", { name: "Favorite fruits" }).click();
  await expect
    .element(page.getByRole("option", { name: "Apple (selected)" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("option", { name: "Banana (not selected)" }))
    .toBeVisible();

  await page.getByRole("option", { name: "Banana (not selected)" }).click();
  await expect
    .element(page.getByRole("option", { name: "Banana (selected)" }))
    .toBeVisible();

  await page.getByRole("option", { name: "Apple (selected)" }).click();
  await expect
    .element(page.getByRole("option", { name: "Apple (not selected)" }))
    .toBeVisible();
});
