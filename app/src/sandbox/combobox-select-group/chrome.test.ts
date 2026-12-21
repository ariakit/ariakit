import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const select = page.getByRole("combobox", { name: "Favorite food" });
const banana = page.getByRole("option", { name: "Banana" });

test("hover on item", async () => {
  await select.click();
  await banana.hover();
  await expectActiveDescendant(banana);
  await page.getByText("Dairy").hover();
  await expect.element(banana).not.toHaveFocus();

  await expect.element(select).toHaveFocus();
  await expect.element(select).not.toHaveAttribute("aria-activedescendant");
  await banana.hover();
  await expectActiveDescendant(banana);
});

// Without the closed-popup gate, the stale active item would be restored and
// the arrow key would move nothing.
test("arrow keys still move after hovering out of the items", async () => {
  await select.click();
  await banana.hover();
  await page.getByText("Dairy").hover();
  await expect.element(select).not.toHaveAttribute("aria-activedescendant");
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(page.getByRole("option", { name: "Apple" }));
});
