import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("show/hide on tap", async ({ page }) => {
    await page
      .getByRole("combobox", { name: "Your favorite fruit", exact: true })
      .tap();
    await expect(page.getByRole("listbox")).toBeVisible();
    await page.getByRole("document").click({ position: { x: 10, y: 10 } });
    await expect(page.getByRole("listbox")).not.toBeVisible();
    await expect(page.getByRole("combobox")).not.toBeFocused();
  });

  test("hide when tapping on item", async ({ page }) => {
    await page
      .getByRole("combobox", { name: "Your favorite fruit", exact: true })
      .tap();
    await page.getByRole("option", { name: "🍎 Apple", exact: true }).tap();
    await expect(page.getByRole("listbox")).not.toBeVisible();
    await expect(page.getByRole("combobox")).toBeFocused();
  });

  test("hide when tapping on item after clicking outside", async ({ page }) => {
    await page.getByRole("combobox").tap();
    await page.getByRole("document").click({ position: { x: 10, y: 10 } });
    await page.getByRole("combobox").tap();
    await page.getByRole("option", { name: "🍎 Apple", exact: true }).tap();
    await expect(page.getByRole("listbox")).not.toBeVisible();
    await expect(page.getByRole("combobox")).toBeFocused();
  });
});
