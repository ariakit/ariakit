import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/8903
test("confirming a removal after a reset keeps the array unchanged", async () => {
  await page.getByRole("button", { name: "Add C" }).click();
  await page.getByRole("button", { name: "Remove C" }).click();
  await page.getByRole("button", { name: "Reset form" }).click();
  await expect
    .element(page.getByText(/^Tags:/))
    .toHaveTextContent('Tags: ["A","B"]');

  await page.getByRole("button", { name: "Confirm removal" }).click();
  // The button unmounts in the same commit that shows the removal result.
  await expect
    .element(page.getByRole("button", { name: "Confirm removal" }))
    .toHaveLength(0);
  await expect
    .element(page.getByText(/^Tags:/))
    .toHaveTextContent('Tags: ["A","B"]');
});
