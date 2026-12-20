import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  expectScroll,
  getMenuWrapper,
  waitForScrollHandler,
} from "./browser.test-helper.ts";

test("show/hide with click", async () => {
  const historyMenu = page.getByRole("menu", { name: "History" });
  const recentlyClosedWindowsMenu = page.getByRole("menu", {
    name: "Recently closed windows",
  });

  await page.getByRole("button", { name: "Options" }).click();
  await expect
    .element(page.getByRole("menu", { name: "Options" }))
    .toBeVisible();
  const wrapper = getMenuWrapper();
  await page.getByRole("menuitem", { name: "History" }).click();
  await expectScroll(wrapper, 1);
  await expect.element(historyMenu).toBeVisible();
  await waitForScrollHandler();
  await page.getByRole("menuitem", { name: "Recently closed windows" }).click();
  await expectScroll(wrapper, 2);
  await recentlyClosedWindowsMenu
    .getByRole("menuitem", { name: "Back to parent menu" })
    .click();
  await expect.element(recentlyClosedWindowsMenu).not.toBeInTheDocument();
  await historyMenu
    .getByRole("menuitem", { name: "Back to parent menu" })
    .click();
  await expectScroll(wrapper, 0);
  await expect.element(historyMenu).not.toBeInTheDocument();
});

test("show/hide with keyboard", async () => {
  const menu = page.getByRole("menu", { name: "History" });

  page.getByRole("button", { name: "Options" }).element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("menuitem", { name: "New Tab" }))
    .toHaveFocus();
  const wrapper = getMenuWrapper();
  await userEvent.keyboard("h");
  await userEvent.keyboard("{Enter}");
  await expectScroll(wrapper, 1);
  await expect
    .element(menu.getByRole("menuitem", { name: "Back to parent menu" }))
    .toHaveFocus();
  await userEvent.keyboard("rr");
  await waitForScrollHandler();
  await userEvent.keyboard("{ArrowRight}");
  await expectScroll(wrapper, 2);
  await userEvent.keyboard(" ");
  await expectScroll(wrapper, 1);
  // Close the submenu before unmount so its trigger can take focus.
  await menu.getByRole("menuitem", { name: "Back to parent menu" }).click();
  await expect
    .element(page.getByRole("menuitem", { name: "History" }))
    .toHaveFocus();
});
