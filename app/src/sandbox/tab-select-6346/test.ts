import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/6346
test("activates the tab selected by setSelectedId after the popover opens", async () => {
  await page.getByRole("combobox", { name: "Grocery" }).click();
  await expect
    .element(page.getByRole("tab", { name: "Fruits" }))
    .toHaveAttribute("aria-selected", "true");

  await page.getByRole("button", { name: "Browse vegetables" }).click();

  await expect
    .element(page.getByRole("tab", { name: "Vegetables" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tab", { name: "Vegetables" }))
    .toHaveAttribute("data-active-item");
  await expect
    .element(page.getByRole("tab", { name: "Vegetables" }))
    .not.toHaveAttribute("tabindex", "-1");

  await page.getByRole("button", { name: "Browse fruits" }).click();

  await expect
    .element(page.getByRole("tab", { name: "Fruits" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tab", { name: "Fruits" }))
    .toHaveAttribute("data-active-item");
  await expect
    .element(page.getByRole("tab", { name: "Fruits" }))
    .not.toHaveAttribute("tabindex", "-1");
});

// https://github.com/ariakit/ariakit/issues/6346
test("activates the tab selected by setSelectedId after the popover toggles", async () => {
  await page.getByRole("combobox", { name: "Grocery" }).click();
  await expect
    .element(page.getByRole("tab", { name: "Fruits" }))
    .toHaveAttribute("aria-selected", "true");

  await page.getByRole("button", { name: "Browse vegetables" }).click();
  await expect
    .element(page.getByRole("tab", { name: "Vegetables" }))
    .toHaveAttribute("aria-selected", "true");

  await page.getByRole("combobox", { name: "Grocery" }).click();
  await expect
    .element(page.getByRole("combobox", { name: "Grocery" }))
    .toHaveAttribute("aria-expanded", "false");

  await page.getByRole("combobox", { name: "Grocery" }).click();
  await expect
    .element(page.getByRole("tab", { name: "Fruits" }))
    .toHaveAttribute("aria-selected", "true");

  await page.getByRole("button", { name: "Browse vegetables" }).click();

  await expect
    .element(page.getByRole("tab", { name: "Vegetables" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tab", { name: "Vegetables" }))
    .toHaveAttribute("data-active-item");
  await expect
    .element(page.getByRole("tab", { name: "Vegetables" }))
    .not.toHaveAttribute("tabindex", "-1");

  await page.getByRole("button", { name: "Browse fruits" }).click();

  await expect
    .element(page.getByRole("tab", { name: "Fruits" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tab", { name: "Fruits" }))
    .toHaveAttribute("data-active-item");
  await expect
    .element(page.getByRole("tab", { name: "Fruits" }))
    .not.toHaveAttribute("tabindex", "-1");
});
