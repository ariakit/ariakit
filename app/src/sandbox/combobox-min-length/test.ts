import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const input = page.getByRole("combobox");
const apple = page.getByRole("option", { name: /Apple/ });
const listbox = page.getByRole("listbox");

test("popover is not shown on click when combobox is pristine", async () => {
  await expect.element(listbox).not.toBeInTheDocument();
  await input.click();
  await expect.element(listbox).not.toBeInTheDocument();
});

test("popover is not shown on arrow down key when combobox is pristine", async () => {
  await userEvent.tab();
  await expect.element(listbox).not.toBeInTheDocument();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(listbox).not.toBeInTheDocument();
});

test("show popover after typing", async () => {
  await userEvent.tab();
  await userEvent.keyboard("a");
  await expect.element(listbox).toBeVisible();
});

test("popover is shown on click when combobox is dirty", async () => {
  await userEvent.tab();
  await userEvent.keyboard("a");
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
  await input.click();
  await expect.element(listbox).toBeVisible();
  await expect.element(apple).not.toHaveFocus();
  await expect.element(input).not.toHaveAttribute("aria-activedescendant");
});

test("popover is shown on arrow down key when combobox is dirty", async () => {
  await userEvent.tab();
  await userEvent.keyboard("a");
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(listbox).toBeVisible();
  await expect.element(apple).not.toHaveFocus();
  await expect.element(input).not.toHaveAttribute("aria-activedescendant");
});
