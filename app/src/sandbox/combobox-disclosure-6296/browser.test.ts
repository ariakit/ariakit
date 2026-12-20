import { expect, test } from "vitest";
import { page } from "vitest/browser";

// Reproduces https://github.com/ariakit/ariakit/issues/6296

test("honors prevented mousedown on disclosure", async () => {
  await page.getByRole("textbox", { name: "Notes" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "Notes" }))
    .toHaveFocus();

  await page.getByRole("button", { name: "Show popup" }).click();

  await expect.element(page.getByRole("listbox")).toBeVisible();
  await expect
    .element(page.getByRole("textbox", { name: "Notes" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("combobox", { name: "Fruit" }))
    .not.toHaveFocus();
});
