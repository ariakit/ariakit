import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const input = page.getByRole("combobox", { name: "Your favorite fruit" });
const listbox = page.getByRole("listbox");

test("autocomplete on arrow down key", async () => {
  await userEvent.tab();
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard("a");
  await expect.element(listbox).toBeVisible();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(input).toHaveValue("Apple");
});

test("autocomplete on arrow up key", async () => {
  await userEvent.tab();
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard("w");
  await expect.element(listbox).toBeVisible();
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(input).toHaveValue("Watermelon");
});

test("clicking on combobox input makes the inline autocomplete the value", async () => {
  await userEvent.tab();
  await userEvent.keyboard("w");
  await userEvent.keyboard("{ArrowUp}");
  await input.click();
  await expect.element(input).toHaveValue("Watermelon");
});

// https://github.com/ariakit/ariakit/issues/9056
test("does not complete a tag that was just deselected when its ID changes", async () => {
  const combobox = page.getByRole("combobox", { name: "Tags" });
  await combobox.click();
  await userEvent.keyboard("A{ArrowDown}");
  const apple = page
    .getByRole("group", { name: "Recent" })
    .getByRole("option", { name: "Apple" });
  await expect.element(apple).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{Enter}");
  await expect.element(apple).toHaveAttribute("aria-selected", "false");
  await expect
    .element(combobox)
    .toHaveAttribute("aria-activedescendant", "Recent-Apple-unselected");
  await expect.element(combobox).toHaveValue("A");

  // Another option can complete the value, also when it has the same one.
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(combobox)
    .toHaveAttribute("aria-activedescendant", "All-tags-Apple-unselected");
  await expect.element(combobox).toHaveValue("Apple");
});
