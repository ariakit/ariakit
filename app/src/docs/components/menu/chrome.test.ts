import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const button = page.getByRole("button", { name: "Actions" });
const menu = page.getByRole("menu", { name: "Actions" });
const edit = menu.getByRole("menuitem", { name: "Edit" });
const share = menu.getByRole("menuitem", { name: "Share" });
const report = menu.getByRole("menuitem", { name: "Report" });

test("opens on click and closes when an item is clicked", async () => {
  await expect.element(button).toBeVisible();
  await expect.element(menu).not.toBeInTheDocument();
  await button.click();
  await expect.element(menu).toBeVisible();
  await share.click();
  await expect.element(menu).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});

test("moves through the enabled items with the keyboard", async () => {
  await userEvent.tab();
  await expect.element(button).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(edit).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(share).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(report).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(menu).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});

test("opens at the last item with the Up arrow key", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(report).toHaveFocus();
});

test("moves to an item by its first letter", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(edit).toHaveFocus();
  await userEvent.keyboard("r");
  await expect.element(report).toHaveFocus();
});

test("closes on Escape and moves focus back to the button", async () => {
  await button.click();
  await expect.element(menu).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(menu).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});
