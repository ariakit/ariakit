import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

test("keyboard opening restores the selected item before moving and committing", async () => {
  await page
    .getByRole("button", { name: "Show public-select-items-unmount" })
    .click();
  const select = page.getByRole("combobox", {
    name: "Unmounting favorite fruit",
  });
  await page.getByText("Unmounting favorite fruit").click();
  await expect.element(select).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("listbox")).toHaveFocus();
  await expectActiveDescendant(page.getByRole("option", { name: "Apple" }));
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(page.getByRole("option", { name: "Banana" }));
  await userEvent.keyboard("{Enter}");
  await expect.element(select).toHaveTextContent("Banana");
  await expect.element(select).toHaveFocus();
  await expect
    .element(page.getByRole("listbox", { includeHidden: true }))
    .toHaveLength(0);
});
