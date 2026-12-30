import { expect, test } from "vitest";
import { page, commands } from "vitest/browser";
import {
  expectScroll,
  getMenuWrapper,
  waitForScrollHandler,
} from "./browser.test-helper.ts";

test("hide with wheel", async () => {
  const historyItem = page.getByRole("menuitem", { name: "History" });
  const historyMenu = page.getByRole("menu", { name: "History" });
  const recentlyClosedTabsItem = page.getByRole("menuitem", {
    name: "Recently closed tabs",
  });

  await page.getByRole("button", { name: "Options" }).click();
  await expect
    .element(page.getByRole("menu", { name: "Options" }))
    .toBeVisible();
  const wrapper = getMenuWrapper();
  await historyItem.click();
  await expectScroll(wrapper, 1);
  await expect.element(historyMenu).toBeVisible();
  await waitForScrollHandler();
  await recentlyClosedTabsItem.click();
  await expectScroll(wrapper, 2);
  await commands.wheel(-200, 0);
  await expectScroll(wrapper, 1);
  await expect.element(recentlyClosedTabsItem).toHaveFocus();
  await expect
    .element(page.getByRole("menu", { name: "Recently closed tabs" }))
    .not.toBeInTheDocument();
  await commands.wheel(-200, 0);
  await expectScroll(wrapper, 0);
  await expect.element(historyItem).toHaveFocus();
  await expect.element(historyMenu).not.toBeInTheDocument();
});
