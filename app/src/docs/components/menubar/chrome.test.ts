import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const menubar = page.getByRole("menubar", { name: "Editor" });

function getItem(name: string) {
  return menubar.getByRole("menuitem", { name });
}

function getMenu(name: string) {
  return page.getByRole("menu", { name });
}

function getMenuItem(menu: string, name: string) {
  return getMenu(menu).getByRole("menuitem", { name, exact: true });
}

test("opens the other menus on hover after the first click", async () => {
  await getItem("File").click();
  await expect.element(getMenu("File")).toBeVisible();
  await getItem("Edit").hover();
  await expect.element(getMenu("Edit")).toBeVisible();
  await expect.element(getMenu("File")).not.toBeInTheDocument();
  await getMenuItem("Edit", "Copy").click();
  await expect.element(getMenu("Edit")).not.toBeInTheDocument();
});

test("is one tab stop, and the arrow keys move through the bar", async () => {
  await userEvent.tab();
  await expect.element(getItem("File")).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(getItem("Edit")).toHaveFocus();
  await userEvent.tab();
  await expect.element(getItem("Edit")).not.toHaveFocus();
  await expect.element(getItem("View")).not.toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect.element(getItem("Edit")).toHaveFocus();
});

test("moves from an open menu to the next one with the keyboard", async () => {
  await userEvent.tab();
  await expect.element(getItem("File")).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(getMenuItem("File", "New tab")).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(getMenu("Edit")).toBeVisible();
  await expect.element(getMenu("File")).not.toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  await expect.element(getMenu("Edit")).not.toBeInTheDocument();
  await expect.element(getItem("Edit")).toHaveFocus();
});
