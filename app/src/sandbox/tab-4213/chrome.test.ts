import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/4213
test("moves focus after controlled tab selection", async () => {
  page.getByRole("tab", { name: "Vegetables" }).element().focus();
  await expect
    .element(page.getByRole("tab", { name: "Vegetables" }))
    .toHaveFocus();

  await page.getByRole("tab", { name: "Vegetables" }).click();

  await expect
    .element(page.getByRole("tab", { name: "Meat" }))
    .toHaveAttribute("aria-selected", "true");
  await expect.element(page.getByRole("tab", { name: "Meat" })).toHaveFocus();

  await userEvent.keyboard("{ArrowRight}");

  await expect.element(page.getByRole("tab", { name: "Fruits" })).toHaveFocus();
});

test("does not move focus after controlled tab selection outside the tab list", async () => {
  const button = page.getByRole("button", { name: "Select vegetables" });
  await button.click();
  await expect.element(button).toHaveFocus();

  await expect
    .element(page.getByRole("tab", { name: "Meat" }))
    .toHaveAttribute("aria-selected", "true");
  await expect.element(button).toHaveFocus();
});

test("does not move focus after controlled tab selection inside a tab panel", async () => {
  const textbox = page.getByRole("textbox", { name: "Fruit note" });
  textbox.element().focus();
  await expect.element(textbox).toHaveFocus();

  await expect
    .element(page.getByRole("tab", { name: "Meat" }))
    .toHaveAttribute("aria-selected", "true");
  await expect.element(textbox).toHaveFocus();
});

test("does not move focus after controlled selection of a disabled tab", async () => {
  page.getByRole("tab", { name: "Fruits" }).element().focus();
  await expect.element(page.getByRole("tab", { name: "Fruits" })).toHaveFocus();

  await userEvent.keyboard("d");

  await expect
    .element(page.getByRole("tab", { name: "Dairy" }))
    .toHaveAttribute("aria-selected", "true");
  await expect.element(page.getByRole("tab", { name: "Fruits" })).toHaveFocus();
});
