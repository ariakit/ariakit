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
