import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const select = page.getByRole("combobox", { name: "Favorite food" });
const listbox = page.getByRole("listbox");
const cake = page.getByRole("option", { name: "Cake" });
const chocolate = page.getByRole("option", { name: "Chocolate" });

test("default value", async () => {
  await expect.element(select).toMatchTextContent("2 food selected");
});

test("show/hide on click", async () => {
  await expect.element(listbox).not.toBeInTheDocument();
  await select.click();
  await expect.element(listbox).toBeVisible();
  await expect.element(select).toHaveFocus();
  await expectActiveDescendant(cake);
  await expect
    .element(page.getByRole("option", { name: "Apple" }))
    .toHaveAttribute("aria-selected", "true");
  await expect.element(cake).toHaveAttribute("aria-selected", "true");
  await select.click();
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(select).toHaveFocus();
  await expect.element(select).toMatchTextContent("2 food selected");
});

test("show/hide on enter", async () => {
  await expect.element(listbox).not.toBeInTheDocument();
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await expect.element(listbox).toBeVisible();
  await expect.element(select).toHaveFocus();
  await expectActiveDescendant(cake);
  await expect
    .element(page.getByRole("option", { name: "Apple" }))
    .toHaveAttribute("aria-selected", "true");
  await expect.element(cake).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(select).toHaveFocus();
});

test("show/hide on space", async () => {
  await expect.element(listbox).not.toBeInTheDocument();
  await userEvent.tab();
  await userEvent.keyboard(" ");
  await expect.element(listbox).toBeVisible();
  await expect.element(select).toHaveFocus();
  await expectActiveDescendant(cake);
  await expect
    .element(page.getByRole("option", { name: "Apple" }))
    .toHaveAttribute("aria-selected", "true");
  await expect.element(cake).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(select).toHaveFocus();
});

test("select with keyboard", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(cake);
  await userEvent.keyboard("cccc");
  await expectActiveDescendant(chocolate);
  await userEvent.keyboard("{Enter}");
  await expect.element(chocolate).toHaveAttribute("aria-selected", "true");
  await expect.element(select).toMatchTextContent("3 food selected");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(select).toHaveFocus();
  await expect.element(select).toMatchTextContent("3 food selected");
  await userEvent.keyboard("{ArrowUp}");
  await expectActiveDescendant(chocolate);
  await userEvent.keyboard(" ");
  await expect.element(select).toMatchTextContent("2 food selected");
  await userEvent.keyboard("br");
  await expectActiveDescendant(page.getByRole("option", { name: "Broccoli" }));
});

test("select on click", async () => {
  await select.click();
  await chocolate.click();
  await expect.element(chocolate).toHaveAttribute("aria-selected", "true");
  await expect.element(select).toMatchTextContent("3 food selected");
  await chocolate.click();
  await expect.element(chocolate).toHaveAttribute("aria-selected", "false");
  await expect.element(select).toMatchTextContent("2 food selected");
  await cake.click();
  await expect.element(cake).toHaveAttribute("aria-selected", "false");
  await expect.element(select).toMatchTextContent("Apple");
});
