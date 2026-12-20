import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// Motion makes the exiting menu inert while one of its items has focus. Each
// browser engine handles focus inside a new inert subtree on its own, and jsdom
// doesn't model it, so this runs in every desktop browser.
test("hide with Escape restores focus to the menu button", async () => {
  const button = page.getByRole("button", { name: "Options" });

  await button.click();
  await expect
    .element(page.getByRole("menu", { name: "Options" }))
    .toBeVisible();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("menuitem", { name: "Edit" }))
    .toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(button).toHaveFocus();
  await expect.element(button).toHaveAttribute("aria-expanded", "false");
  await expect
    .element(page.getByRole("menu", { name: "Options", includeHidden: true }))
    .toHaveLength(0);
  await expect.element(button).toHaveFocus();
});
