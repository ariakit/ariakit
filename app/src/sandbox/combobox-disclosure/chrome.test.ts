import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const showButton = page.getByRole("button", { name: "Show popup" });
const hideButton = page.getByRole("button", { name: "Hide popup" });
const listbox = page.getByRole("listbox");

test("show and hide popup with disclosure button", async () => {
  await expect.element(showButton).toHaveAttribute("aria-expanded", "false");
  await showButton.click();
  await expect.element(hideButton).toHaveAttribute("aria-expanded", "true");
  await expect.element(listbox).toBeVisible();
  await hideButton.click();
  await expect.element(showButton).toHaveAttribute("aria-expanded", "false");
  await expect.element(listbox).not.toBeInTheDocument();
});

test("show and hide popup with combobox", async () => {
  await expect.element(showButton).toHaveAttribute("aria-expanded", "false");
  await page.getByRole("combobox").click();
  await expect.element(hideButton).toHaveAttribute("aria-expanded", "true");
  await expect.element(listbox).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(showButton).toHaveAttribute("aria-expanded", "false");
  await expect.element(listbox).not.toBeInTheDocument();
});

test("keep focus on combobox if disclosure button pressed", async () => {
  await showButton.click();
  await userEvent.keyboard("abc");
  await expect.element(page.getByRole("combobox")).toHaveFocus();
  await hideButton.click();
  await expect.element(page.getByRole("combobox")).toHaveFocus();
});
