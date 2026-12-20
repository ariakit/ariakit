import { expect, test } from "vitest";
import { page } from "vitest/browser";

// Reproduces https://github.com/ariakit/ariakit/issues/6331
test("keeps parent stores in sync when a parent clamps the child value", async () => {
  await page.getByRole("button", { name: "Add 3" }).click();
  await expect
    .element(page.getByRole("status", { name: "Selected" }))
    .toHaveTextContent("3");
  await expect
    .element(page.getByRole("status", { name: "Cart" }))
    .toHaveTextContent("3");
  await expect
    .element(page.getByRole("status", { name: "Order summary" }))
    .toHaveTextContent("3");

  await page.getByRole("button", { name: "Add 3" }).click();
  await expect
    .element(page.getByRole("status", { name: "Selected" }))
    .toHaveTextContent("5");
  await expect
    .element(page.getByRole("status", { name: "Cart" }))
    .toHaveTextContent("5");
  await expect
    .element(page.getByRole("status", { name: "Order summary" }))
    .toHaveTextContent("5");
});
