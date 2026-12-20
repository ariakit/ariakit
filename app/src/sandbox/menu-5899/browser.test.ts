import { expect, test } from "vitest";
import { page } from "vitest/browser";

const menuButtons = ["Boolean", "Callback"] as const;

for (const name of menuButtons) {
  // Safari doesn't focus clicked buttons natively and Ariakit does it there, so
  // the click case runs in every engine.
  test(`${name} autoFocusOnShow false does not focus menu on click`, async () => {
    const menuButton = page.getByRole("button", { name });

    await menuButton.click();
    await expect.element(page.getByRole("menu", { name })).toBeVisible();
    await expect.element(menuButton).toHaveFocus();
  });
}
