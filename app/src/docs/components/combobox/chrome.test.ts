import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const input = page.getByRole("combobox", { name: "Your favorite fruit" });
const listbox = page.getByRole("listbox", { name: "Your favorite fruit" });
const apple = page.getByRole("option", { name: "Apple" });
const grape = page.getByRole("option", { name: "Grape" });

test("opens on click and picks an item with the mouse", async () => {
  await expect.element(input).toBeVisible();
  await expect.element(listbox).not.toBeInTheDocument();
  await input.click();
  await expect.element(listbox).toBeVisible();
  await grape.click();
  await expect.element(input).toHaveValue("Grape");
  await expect.element(listbox).not.toBeInTheDocument();
});

test("picks an item with the keyboard while the input keeps focus", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(listbox).toBeVisible();
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(apple);
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(grape);
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveValue("Grape");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(input).toHaveFocus();
});

test("shows every item for any text, and keeps the text on Escape", async () => {
  await userEvent.tab();
  await userEvent.keyboard("Mango");
  await expect.element(listbox).toBeVisible();
  await expect.element(page.getByRole("option")).toHaveLength(5);
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(input).toHaveValue("Mango");
  await expect.element(input).toHaveFocus();
});
