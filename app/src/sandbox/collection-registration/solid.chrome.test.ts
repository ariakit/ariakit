import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("moves a renamed item between lists without losing its note", async () => {
  const groceries = page.getByRole("status", { name: "Groceries" });
  const favorites = page.getByRole("status", { name: "Favorites" });
  const note = page.getByRole("textbox", { name: "Shopping note" });
  await expect.element(groceries).toHaveTextContent("Milk, Pear");
  await note.fill("Buy two");
  await page.getByRole("button", { name: "Substitute apple" }).click();
  await expect.element(groceries).toHaveTextContent("Milk, Apple");
  await page.getByRole("button", { name: "Move to favorites" }).click();
  await expect.element(groceries).toHaveTextContent("Milk");
  await expect.element(favorites).toHaveTextContent("Apple");
  await expect.element(note).toHaveValue("Buy two");
});

test("a saved item can be focused after its store and element change", async () => {
  await expect
    .element(page.getByRole("status", { name: "Groceries" }))
    .toHaveTextContent("Milk, Pear");
  await page.getByRole("button", { name: "Save milk" }).click();
  await expect
    .element(page.getByRole("status", { name: "Groceries" }))
    .toHaveTextContent("Pear");
  await expect
    .element(page.getByRole("status", { name: "Favorites" }))
    .toHaveTextContent("Milk");
  await page.getByRole("button", { name: "Go to saved milk" }).click();
  await expect
    .element(page.getByRole("region", { name: "Saved milk" }))
    .toHaveFocus();
});

test("merges product details only while the items are shown", async () => {
  const summary = page.getByRole("status", { name: "Order summary" });
  const toggle = page.getByRole("button", { name: "Toggle details" });
  await expect.element(summary).toHaveTextContent("Gift note, Pear $2");
  await page.getByRole("textbox", { name: "Product name" }).fill("Plum");
  await expect.element(summary).toHaveTextContent("Gift note, Plum $2");
  await toggle.click();
  await expect.element(summary).toHaveTextContent("Empty");
  await toggle.click();
  await expect.element(summary).toHaveTextContent("Gift note, Plum $2");
});
