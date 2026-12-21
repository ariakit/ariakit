import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("shows the section of the clicked tab", async () => {
  const nav = page.getByRole("navigation", { name: "Settings" });
  await expect
    .element(nav.getByRole("link", { name: "General" }))
    .toHaveAttribute("aria-current", "page");
  await expect
    .element(page.getByRole("region", { name: "General" }))
    .toBeVisible();
  await nav.getByRole("link", { name: "Billing" }).click();
  await expect
    .element(nav.getByRole("link", { name: "Billing" }))
    .toHaveAttribute("aria-current", "page");
  await expect
    .element(nav.getByRole("link", { name: "General" }))
    .not.toHaveAttribute("aria-current");
  await expect
    .element(page.getByRole("region", { name: "Billing" }))
    .toBeVisible();
});
