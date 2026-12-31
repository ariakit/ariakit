import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("only the automatic divider follows the toolbar orientation", async () => {
  const toolbar = page.getByRole("toolbar", { name: "Find and replace" });
  const automatic = toolbar.getByRole("separator", { name: "Search options" });
  const fixed = toolbar.getByRole("separator", { name: "Replacement" });
  await expect
    .element(toolbar)
    .toHaveAttribute("aria-orientation", "horizontal");
  await expect
    .element(automatic)
    .toHaveAttribute("aria-orientation", "vertical");
  await expect.element(fixed).toHaveAttribute("aria-orientation", "horizontal");

  await page.getByRole("button", { name: "vertical" }).click();
  await expect.element(toolbar).toHaveAttribute("aria-orientation", "vertical");
  await expect
    .element(automatic)
    .toHaveAttribute("aria-orientation", "horizontal");
  await expect.element(fixed).toHaveAttribute("aria-orientation", "horizontal");

  await page.getByRole("button", { name: "both" }).click();
  await expect.element(toolbar).not.toHaveAttribute("aria-orientation");
});
