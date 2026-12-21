import { expect, test } from "vitest";
import { page } from "vitest/browser";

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
