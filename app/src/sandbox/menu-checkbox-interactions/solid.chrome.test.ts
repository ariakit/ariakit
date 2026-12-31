import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("canceling a required alert change keeps its check and allows other choices", async () => {
  await page.getByRole("button", { name: "Manage alerts" }).click();
  const menu = page.getByRole("menu", { name: "Account alerts" });
  await expect
    .element(menu)
    .toHaveAccessibleDescription("Choose which emails to receive");
  const required = menu.getByRole("menuitemcheckbox", { name: "Sign-ins" });
  const updates = menu.getByRole("menuitemcheckbox", {
    name: "Product updates",
  });
  await expect.element(required).toHaveAttribute("aria-checked", "true");
  await required.click();
  await expect
    .element(menu.getByRole("status"))
    .toHaveTextContent("Sign-in alerts are required");
  await expect.element(required).toHaveAttribute("aria-checked", "true");
  await expect.element(required).toMatchTextContent("✓");
  await expect.element(updates).not.toMatchTextContent("✓");
  await updates.click();
  await expect.element(updates).toHaveAttribute("aria-checked", "true");
  await expect.element(updates).toMatchTextContent("✓");
  await expect.element(menu).toHaveAttribute("data-open");
});
