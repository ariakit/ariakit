import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("default selected tab", async () => {
  await expect
    .element(page.getByRole("tab", { name: "Vegetables" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tabpanel", { name: "Vegetables" }))
    .toBeVisible();
});

test("select with keyboard", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("tab", { name: "Meat" }))
    .toHaveAttribute("aria-selected", "true");
  await expect.element(page.getByRole("tab", { name: "Meat" })).toHaveFocus();
  await expect
    .element(page.getByRole("tabpanel", { name: "Meat" }))
    .toBeVisible();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("tab", { name: "Fruits" }))
    .toHaveAttribute("aria-selected", "true");
  await expect.element(page.getByRole("tab", { name: "Fruits" })).toHaveFocus();
  await expect
    .element(page.getByRole("tabpanel", { name: "Fruits" }))
    .toBeVisible();
  await userEvent.keyboard("{ArrowLeft}");
  await expect
    .element(page.getByRole("tab", { name: "Meat" }))
    .toHaveAttribute("aria-selected", "true");
  await expect.element(page.getByRole("tab", { name: "Meat" })).toHaveFocus();
  await expect
    .element(page.getByRole("tabpanel", { name: "Meat" }))
    .toBeVisible();
});

test("select with mouse", async () => {
  await page.getByRole("tab", { name: "Meat" }).click();
  await expect
    .element(page.getByRole("tab", { name: "Meat" }))
    .toHaveAttribute("aria-selected", "true");
  await expect.element(page.getByRole("tab", { name: "Meat" })).toHaveFocus();
  await expect
    .element(page.getByRole("tabpanel", { name: "Meat" }))
    .toBeVisible();
});

test("do not select with focus (e.g., screen reader focus)", async () => {
  page.getByRole("tab", { name: "Fruits" }).element().focus();
  await expect
    .element(page.getByRole("tab", { name: "Vegetables" }))
    .toHaveAttribute("aria-selected", "true");
  await expect.element(page.getByRole("tab", { name: "Fruits" })).toHaveFocus();
  await expect
    .element(page.getByRole("tabpanel", { name: "Vegetables" }))
    .toBeVisible();
});
