import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";
import "../combobox-multiple/chrome.test.ts";

// https://github.com/ariakit/ariakit/issues/6848
test("click on listbox then move through items with keyboard", async () => {
  await page.getByRole("combobox").click();
  await expect.element(page.getByRole("combobox")).toHaveFocus();
  // Leave a strip that belongs to the list. A click at its center would select
  // one of the options.
  const listbox = page.getByRole("listbox");
  listbox.element().style.paddingTop = "16px";
  await listbox.click({ position: { x: 8, y: 8 } });
  await expect.element(page.getByRole("combobox")).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(page.getByRole("option", { name: "Apple" }));
  await expect.element(page.getByRole("combobox")).toHaveFocus();
});
