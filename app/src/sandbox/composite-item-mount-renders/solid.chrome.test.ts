import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// Solid resolves the dialog's initial focus after the items have registered.
// Virtual focus leaves only the search field in the tab order.
test("moves through results from the search field after the list", async () => {
  await page.getByRole("button", { name: "Find a fruit" }).click();
  const search = page.getByRole("combobox", { name: "Search fruits" });
  const list = page.getByRole("listbox", { name: "Results" });
  const apple = list.getByRole("option", { name: "Apple" });
  await expect.element(apple).toHaveAttribute("tabindex", "-1");
  await expect.element(apple).toHaveAttribute("data-active-item");
  await expect.element(search).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(list.getByRole("option", { name: "Banana" }))
    .toHaveAttribute("data-active-item");
  await expect.element(search).toHaveFocus();
});
