import { expect, test } from "vitest";
import { page } from "vitest/browser";

// Reproduces https://github.com/ariakit/ariakit/issues/6318
test("syncs boolean item checked state with menu values", async () => {
  await page.getByRole("button", { name: "View" }).click();

  await expect
    .element(page.getByRole("menuitemcheckbox", { name: "Show sidebar" }))
    .toHaveAttribute("aria-checked", "true");
  await expect
    .element(page.getByRole("menuitemcheckbox", { name: "Minimap" }))
    .toHaveAttribute("aria-checked", "true");
  await expect
    .element(page.getByRole("status", { name: "Menu values" }))
    .toMatchTextContent('{"showSidebar":true,"minimap":true}');
});

test("does not leak defaultChecked to the rendered menu item", async () => {
  await page.getByRole("button", { name: "Preferences" }).click();

  const item = page.getByRole("menuitemradio", { name: "Compact" });
  await expect.element(item).toBeVisible();
  await expect.element(item).toHaveAttribute("aria-checked", "true");
  await expect.element(item).not.toHaveAttribute("data-default-checked-prop");
});
