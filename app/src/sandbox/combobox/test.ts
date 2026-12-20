import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const input = page.getByRole("combobox");
const listbox = page.getByRole("listbox");
const apple = page.getByRole("option", { name: "🍎 Apple" });
const grape = page.getByRole("option", { name: "🍇 Grape" });
const orange = page.getByRole("option", { name: "🍊 Orange" });
const watermelon = page.getByRole("option", { name: "🍉 Watermelon" });

test("show on click", async () => {
  await expect.element(listbox).not.toBeInTheDocument();
  await input.click();
  await expect.element(listbox).toBeVisible();
  await expect.element(apple).not.toHaveFocus();
  await expect.element(input).not.toHaveAttribute("aria-activedescendant");
});

test("label click", async () => {
  await expect.element(listbox).not.toBeInTheDocument();
  await page.getByText("Your favorite fruit").click();
  await expect.element(listbox).not.toBeInTheDocument();
});

test("show on arrow down key", async () => {
  await userEvent.tab();
  await expect.element(listbox).not.toBeInTheDocument();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(listbox).toBeVisible();
  await expect.element(apple).not.toHaveFocus();
  await expect.element(input).not.toHaveAttribute("aria-activedescendant");
});

test("show on arrow up key", async () => {
  await userEvent.tab();
  await expect.element(listbox).not.toBeInTheDocument();
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(listbox).toBeVisible();
  await expect.element(watermelon).not.toHaveFocus();
  await expect.element(input).not.toHaveAttribute("aria-activedescendant");
});

test("show on change", async () => {
  await userEvent.tab();
  await expect.element(listbox).not.toBeInTheDocument();
  await userEvent.keyboard("a");
  await expect.element(listbox).toBeVisible();
  await expect.element(apple).not.toHaveFocus();
  await expect.element(input).not.toHaveAttribute("aria-activedescendant");
});

test("navigate through items with keyboard", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(apple);
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(grape);
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(orange);
});

test("type", async () => {
  await userEvent.tab();
  await userEvent.keyboard("a");
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(apple);
  await userEvent.keyboard("{ArrowLeft}");
  await expectActiveDescendant(apple);
  await userEvent.keyboard("b");
  await expect.element(input).toHaveValue("ba");
  await expect.element(watermelon).not.toHaveFocus();
  await expect.element(input).not.toHaveAttribute("aria-activedescendant");
});

test("set value and hide on item click with mouse", async () => {
  await input.click();
  await expect.element(input).toHaveValue("");
  await orange.click();
  await expect.element(input).toHaveFocus();
  await expect.element(input).toHaveValue("Orange");
  await expect.element(listbox).not.toBeInTheDocument();
});

test("set value and hide on item click with keyboard", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(input).toHaveValue("");
  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveFocus();
  await expect.element(input).toHaveValue("Grape");
  await expect.element(listbox).not.toBeInTheDocument();
});

test("do not set value and hide by pressing space", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(input).toHaveValue("");
  await userEvent.keyboard(" ");
  await expect.element(input).toHaveFocus();
  await expect.element(input).toHaveValue(" ");
  await expect.element(orange).not.toHaveFocus();
  await expect.element(input).not.toHaveAttribute("aria-activedescendant");
  await expect.element(listbox).toBeVisible();
});

test("hide listbox by pressing escape", async () => {
  await input.click();
  await expect.element(listbox).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(input).toHaveFocus();
});

test("hide listbox by clicking outside", async () => {
  await input.click();
  await expect.element(listbox).toBeVisible();
  await userEvent.pointer({ coords: { x: 8, y: 8 }, keys: "[MouseLeft]" });
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(input).not.toHaveFocus();
});

test("re-open listbox when deleting content", async () => {
  await userEvent.tab();
  await userEvent.keyboard("a");
  await expect.element(listbox).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
  await userEvent.keyboard("{Backspace}");
  await expect.element(listbox).toBeVisible();
});

test("clicking on combobox input removes focus from item", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(grape);
  await input.click();
  await expect.element(grape).not.toHaveFocus();
  await expect.element(input).not.toHaveAttribute("aria-activedescendant");
});

test("move cursor on combobox with horizontal keys", async () => {
  await userEvent.tab();
  await userEvent.keyboard("abc");
  await expect.element(input).toHaveProperty("selectionStart", 3);
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(input).toHaveProperty("selectionStart", 2);
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(apple);
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(input).toHaveProperty("selectionStart", 3);
  await userEvent.keyboard("{Home}");
  await expect.element(input).toHaveProperty("selectionStart", 0);
});
