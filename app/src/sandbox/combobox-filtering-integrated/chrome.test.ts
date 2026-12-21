import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const input = page.getByRole("combobox");
const listbox = page.getByRole("listbox");
const apple = page.getByRole("option", { name: "Apple" });
const burger = page.getByRole("option", { name: "Burger" });

test("show/hide popover with click", async () => {
  await input.click();
  await expect.element(listbox).toBeVisible();
  await expect.element(apple).not.toHaveFocus();
  await expect.element(input).not.toHaveAttribute("aria-activedescendant");
  await userEvent.pointer({ coords: { x: 8, y: 8 }, keys: "[MouseLeft]" });
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(input).not.toHaveFocus();
});

test("show/hide popover with keyboard", async () => {
  await userEvent.tab();
  await expect.element(listbox).not.toBeInTheDocument();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(listbox).toBeVisible();
  await expect.element(apple).not.toHaveFocus();
  await expect.element(input).not.toHaveAttribute("aria-activedescendant");
  await userEvent.keyboard("{PageDown}");
  await expectActiveDescendant(page.getByRole("option", { name: "Yogurt" }));
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(input).toHaveFocus();
});

test("hover over items", async () => {
  await input.click();
  await page.getByRole("option", { name: "Banana" }).hover();
  await expectActiveDescendant(page.getByRole("option", { name: "Banana" }));
  await burger.hover();
  await expectActiveDescendant(burger);
  await userEvent.pointer({ coords: { x: 8, y: 8 } });
  await expectActiveDescendant(burger);
  await userEvent.keyboard("{ArrowUp}");
  await expectActiveDescendant(page.getByRole("option", { name: "Broccoli" }));
});

test("filter items", async () => {
  await userEvent.tab();
  await userEvent.keyboard("gr");
  await expect.element(page.getByRole("option")).toHaveLength(3);
  await expectActiveDescendant(burger);
  await expect
    .element(page.getByRole("option", { name: "Grapes" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("option", { name: "Yogurt" }))
    .toBeVisible();
  await userEvent.keyboard("q");
  await expect.element(page.getByRole("option")).toHaveLength(0);
  await expect.element(page.getByText("No results found")).toBeVisible();
});
