import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const select = page.getByRole("combobox", { name: "Favorite fruit" });
const listbox = page.getByRole("listbox", { name: "Favorite fruit" });
const apple = page.getByRole("option", { name: "Apple" });
const banana = page.getByRole("option", { name: "Banana" });
const orange = page.getByRole("option", { name: "Orange" });

test("opens on click and picks an item with the mouse", async () => {
  await expect.element(select).toHaveTextContent("Apple");
  await expect.element(listbox).not.toBeInTheDocument();
  await select.click();
  await expect.element(listbox).toBeVisible();
  await expect.element(apple).toHaveAttribute("aria-selected", "true");
  await banana.click();
  await expect.element(select).toHaveTextContent("Banana");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(select).toHaveFocus();
});

test("picks an enabled item with the keyboard", async () => {
  await userEvent.tab();
  await expect.element(select).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(listbox).toBeVisible();
  await expectActiveDescendant(apple);
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(banana);
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(orange);
  await userEvent.keyboard("{Enter}");
  await expect.element(select).toHaveTextContent("Orange");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(select).toHaveFocus();
});

test("keeps the value on Escape", async () => {
  await select.click();
  await expectActiveDescendant(apple);
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(banana);
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(select).toHaveTextContent("Apple");
  await expect.element(select).toHaveFocus();
});

test("picks an item by its first letter while the list is closed", async () => {
  await userEvent.tab();
  await userEvent.keyboard("o");
  await expect.element(select).toHaveTextContent("Orange");
  await expect.element(listbox).not.toBeInTheDocument();
});
