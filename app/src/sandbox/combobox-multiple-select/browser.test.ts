import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("tabs past a popover rendered as a list", async () => {
  await page.getByRole("combobox").click();
  const list = page.getByRole("listbox");
  await expect.element(list).toBeVisible();
  await expect.element(list).toHaveAttribute("tabindex", "-1");

  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "After combobox" }))
    .toHaveFocus();
});
