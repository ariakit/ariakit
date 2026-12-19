import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/4270
test("modal menu can be closed through its menu button", async () => {
  const menu = page.getByRole("menu");

  const menuButton = page.getByRole("button", { name: "Preview" });

  await menuButton.click();
  await expect.element(menu).toBeVisible();
  await expect.element(menu).toHaveFocus();

  // The modal backdrop absorbs pointer events over the menu button, so the
  // keyboard is how a user gets back to the disclosure that has to work as the
  // way out of the menu.
  await userEvent.tab({ shift: true });
  await expect.element(menuButton).toHaveFocus();

  await userEvent.keyboard("{Enter}");
  await expect.element(menu).not.toBeInTheDocument();
});
