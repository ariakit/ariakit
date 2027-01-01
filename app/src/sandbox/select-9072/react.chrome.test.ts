import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// The bug happened only on React 18, so `pnpm test-react18` covers it.
// https://github.com/ariakit/ariakit/issues/9072
describe.each([
  ["unmountOnHide", "Fruit"],
  ["conditional rendering", "Dessert"],
])("SelectPopover with %s", (_, label) => {
  const select = page.getByRole("combobox", { name: label });
  const list = page.getByRole("listbox");
  const cherry = page.getByRole("option", { name: "Cherry" });
  const grape = page.getByRole("option", { name: "Grape" });

  const openWithKeyboard = async () => {
    await select.click();
    await expect.element(cherry).toHaveAttribute("data-active-item");
    await userEvent.keyboard("{Escape}");
    await expect.element(select).toHaveFocus();
    await expect.element(list).not.toBeInTheDocument();
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(cherry).toHaveAttribute("data-focus-visible");
  };

  test("focuses the list on open", async () => {
    await openWithKeyboard();
    await expect.element(list).toHaveFocus();
    await expect
      .element(list)
      .toHaveAttribute("aria-activedescendant", cherry.element().id);
  });

  test("moves the focus ring to the active item", async () => {
    await openWithKeyboard();
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(grape).toHaveAttribute("data-focus-visible");
    await expect.element(cherry).not.toHaveAttribute("data-focus-visible");
  });
});
