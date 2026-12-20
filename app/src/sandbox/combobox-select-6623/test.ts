import { expect, test } from "vitest";
import { page } from "vitest/browser";
import {
  expectActiveDescendant,
  flushFrames,
} from "#app/test-utils/browser.ts";

const banana = page.getByRole("option", { name: "Banana" });
const search = page.getByRole("combobox", { name: "Search fruits" });
const listbox = page.getByRole("listbox");

// https://github.com/ariakit/ariakit/issues/6623
test("redirects focus to the select when an option is focused on mount", async () => {
  const select = page.getByRole("combobox", { name: "Favorite fruit" });
  await select.click();
  await expect.element(listbox).toBeVisible();
  await expect.element(select).toHaveFocus();
  await expectActiveDescendant(banana);
  await expect.element(banana).toHaveAttribute("data-active-item");
});

// https://github.com/ariakit/ariakit/issues/6623
test("discards the redirect when the option loses focus before the listbox is available", async () => {
  await page.getByRole("checkbox", { name: "Show search" }).click();
  await page.getByRole("combobox", { name: "Favorite fruit" }).click();
  await expect.element(listbox).toBeVisible();
  await expect.element(search).toHaveFocus();
  // The pending redirect runs when the mounted listbox is published. There is
  // no state for a discarded request, so cross the next render.
  await flushFrames();
  await expect.element(search).toHaveFocus();
  await expect.element(listbox).not.toHaveFocus();
});
