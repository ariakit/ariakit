import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("menu items get the role for the new menu element", async () => {
  await page.getByRole("button", { name: "Actions" }).click();
  const item = page.getByText("Edit");
  await expect.element(item).toHaveRole("menuitem");

  await page.getByRole("button", { name: "Change the menu role" }).click();
  await expect.element(item).toHaveRole("option");

  await page.getByRole("button", { name: "Change the menu role" }).click();
  await expect.element(item).toHaveRole("menuitem");
});

test("menu items get the role that changes on the same menu element", async () => {
  await page.getByRole("button", { name: "Views" }).click();
  const item = page.getByText("Board");
  await expect.element(item).toHaveRole("menuitem");

  await page.getByRole("button", { name: "Change the menu role" }).click();
  await expect.element(item).toHaveRole("option");

  await page.getByRole("button", { name: "Change the menu role" }).click();
  await expect.element(item).toHaveRole("menuitem");
});

test("combobox items get the role for the new content element", async () => {
  const item = page.getByText("Apple");
  await expect.element(item).toHaveRole("option");

  await page.getByRole("button", { name: "Change the combobox role" }).click();
  await expect.element(item).toHaveRole("treeitem");

  await page.getByRole("button", { name: "Change the combobox role" }).click();
  await expect.element(item).toHaveRole("option");
});
