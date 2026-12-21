import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("navigate through tabs with keyboard", async () => {
  await userEvent.tab();
  await expect
    .element(page.getByRole("tab", { name: "Vegetables" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("tab", { name: "Vegetables" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tabpanel", { name: "Vegetables" }))
    .toBeVisible();

  await userEvent.keyboard("{ArrowRight}");
  await expect.element(page.getByRole("tab", { name: "Meat" })).toHaveFocus();
  await expect
    .element(page.getByRole("tab", { name: "Meat" }))
    .toHaveAttribute("aria-selected", "false");
  await expect
    .element(page.getByRole("tabpanel", { name: "Meat", includeHidden: true }))
    .not.toBeVisible();
  await expect
    .element(page.getByRole("tab", { name: "Vegetables" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tabpanel", { name: "Vegetables" }))
    .toBeVisible();

  await userEvent.keyboard("{ArrowRight}");
  await expect.element(page.getByRole("tab", { name: "Fruits" })).toHaveFocus();
  await expect
    .element(page.getByRole("tab", { name: "Fruits" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tabpanel", { name: "Fruits" }))
    .toBeVisible();
});
