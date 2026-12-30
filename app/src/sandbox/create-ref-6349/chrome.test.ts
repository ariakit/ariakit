import { expect, test } from "vitest";
import { page } from "vitest/browser";

// Reproduces https://github.com/ariakit/ariakit/issues/6349
test("resets a function-typed ref to its initial value", async () => {
  await expect
    .element(page.getByText("Stored value type: function"))
    .toBeVisible();

  await page.getByRole("button", { name: "Use email handler" }).click();
  await page.getByRole("button", { name: "Focus field" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "Email" }))
    .toHaveFocus();

  await page.getByRole("button", { name: "Restore default" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "Name" }))
    .not.toHaveFocus();
  await expect
    .element(page.getByText("Stored value type: function"))
    .toBeVisible();

  await page.getByRole("button", { name: "Focus field" }).click();
  await expect
    .element(page.getByRole("textbox", { name: "Name" }))
    .toHaveFocus();
});
