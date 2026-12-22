import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("keeps the menu name when the id of the menu button changes", async () => {
  const status = page.getByRole("button", { name: "Status" });
  await expect.element(status).toHaveAttribute("id", "task-1-status");
  await page.getByRole("button", { name: "Next task" }).click();
  await expect.element(status).toHaveAttribute("id", "task-2-status");
  await status.click();
  await expect
    .element(page.getByRole("menu", { name: "Status" }))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/7315
test("does not keep the previous disclosure label", async () => {
  await page.getByRole("button", { name: "Initial disclosure" }).click();

  const menu = page.getByRole("menu");
  await expect.element(menu).toBeVisible();
  await expect
    .element(menu)
    .toHaveAttribute("aria-labelledby", "initial-disclosure");

  await page.getByRole("button", { name: "Replacement disclosure" }).click();

  await expect
    .element(page.getByRole("status", { name: "Current disclosure" }))
    .toMatchTextContent("Replacement disclosure");
  await expect.element(menu).not.toHaveAttribute("aria-labelledby");
});
