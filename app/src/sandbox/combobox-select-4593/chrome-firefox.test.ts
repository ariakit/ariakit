import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/4593
test("ComboboxItem with id={undefined} does not cause infinite loop on click", async () => {
  await page.getByRole("combobox", { name: "Favorite fruit" }).click();
  await expect
    .element(page.getByRole("option", { name: "Apple" }))
    .toBeVisible();
  // Clicking an item when id={undefined} is passed should not throw "Maximum
  // call stack size exceeded" due to an infinite event loop between blur events
  // and focus handling.
  await page.getByRole("option", { name: "Banana" }).click();
  await expect
    .element(page.getByRole("combobox", { name: "Favorite fruit" }))
    .toHaveTextContent("Banana");
});
