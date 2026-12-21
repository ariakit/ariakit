import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const menuButtons = ["Boolean", "Callback"] as const;
// ArrowDown and ArrowUp also open the menu, which the "accepts … focus after it
// is open" tests below cover.
const openKeys = ["Enter", "Space"] as const;

for (const name of menuButtons) {
  for (const key of openKeys) {
    test(`${name} autoFocusOnShow false does not focus menu on ${key}`, async () => {
      const menuButton = page.getByRole("button", { name });

      menuButton.element().focus();
      await userEvent.keyboard(`{${key}}`);

      await expect.element(page.getByRole("menu", { name })).toBeVisible();
      await expect.element(menuButton).toHaveFocus();
    });
  }

  test(`${name} menu accepts ArrowDown focus after it is open`, async () => {
    const menuButton = page.getByRole("button", { name });

    menuButton.element().focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(page.getByRole("menu", { name })).toBeVisible();
    await expect.element(menuButton).toHaveFocus();

    await userEvent.keyboard("{ArrowDown}");
    await expect
      .element(page.getByRole("menuitem", { name: "Edit" }))
      .toHaveFocus();
  });

  if (name === "Callback") {
    test(`${name} autoFocusOnShow false calls the callback`, async () => {
      const menuButton = page.getByRole("button", { name });

      menuButton.element().focus();
      await userEvent.keyboard("{ArrowDown}");

      await expect
        .element(page.getByRole("menuitem", { name: "Edit" }))
        .toHaveAttribute("data-autofocus-on-show-callback", "true");
      await expect.element(menuButton).toHaveFocus();
    });
  }

  test(`${name} menu accepts ArrowUp focus after it is open`, async () => {
    const menuButton = page.getByRole("button", { name });

    menuButton.element().focus();
    await userEvent.keyboard("{ArrowUp}");
    await expect.element(page.getByRole("menu", { name })).toBeVisible();
    await expect.element(menuButton).toHaveFocus();

    await userEvent.keyboard("{ArrowUp}");
    await expect
      .element(page.getByRole("menuitem", { name: "Report" }))
      .toHaveFocus();
  });
}
