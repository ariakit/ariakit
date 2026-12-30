import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/7218
test("selects a combobox item when defaultView is named", async () => {
  await page.getByRole("combobox", { name: "Favorite item" }).click();
  await page.getByRole("option", { name: "Item 24" }).click();

  await expect
    .element(page.getByRole("combobox", { name: "Favorite item" }))
    .toHaveTextContent("Item 24");
});
