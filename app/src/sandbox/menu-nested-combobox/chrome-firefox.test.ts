import { expect, test } from "vitest";
import { page } from "vitest/browser";

// Reproduces https://github.com/ariakit/ariakit/issues/4443
test("MenuButton aria-haspopup should not change when menu with combobox is opened", async () => {
  const menuButton = page.getByRole("button", { name: "Open menu" });

  const initialAriaHasPopup = menuButton
    .element()
    .getAttribute("aria-haspopup");
  expect(initialAriaHasPopup).toBe("dialog");

  await menuButton.click();

  await expect
    .element(page.getByRole("combobox", { name: "Search top-level menu..." }))
    .toBeVisible();

  const afterOpenAriaHasPopup = menuButton
    .element()
    .getAttribute("aria-haspopup");
  expect(afterOpenAriaHasPopup).toBe("dialog");
  expect(afterOpenAriaHasPopup).toBe(initialAriaHasPopup);
});

test("clicking submenu button with combobox should not close parent menu", async () => {
  const cutItem = page.getByRole("menuitem", { name: "Cut" });

  const menuButton = page.getByRole("button", { name: "Actions" });
  await menuButton.click();
  await expect.element(cutItem).toBeVisible();

  // The "Search items" submenu button has aria-haspopup="dialog" because its
  // menu contains a combobox. Clicking it should NOT close the parent menu.
  const submenuButton = page.getByRole("menuitem", { name: "Search items" });
  await expect
    .element(submenuButton)
    .toHaveAttribute("aria-haspopup", "dialog");
  await submenuButton.click();

  await expect.element(cutItem).toBeVisible();
  await expect
    .element(page.getByRole("combobox", { name: "Search submenu..." }))
    .toBeVisible();
});
