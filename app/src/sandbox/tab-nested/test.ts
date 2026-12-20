import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("switch tabs", async () => {
  await expect
    .element(page.getByRole("tab", { name: "Documentation" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tab", { name: "npm" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tabpanel", { name: "npm" }))
    .toBeVisible();

  await page.getByRole("tab", { name: "yarn" }).click();
  await expect
    .element(page.getByRole("tab", { name: "yarn" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tabpanel", { name: "yarn" }))
    .toBeVisible();

  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("tab", { name: "pnpm" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tabpanel", { name: "pnpm" }))
    .toBeVisible();

  await page.getByRole("tab", { name: "Reference" }).click();
  await userEvent.keyboard("{ArrowLeft}");
  await expect
    .element(page.getByRole("tabpanel", { name: "pnpm" }))
    .toBeVisible();
});
