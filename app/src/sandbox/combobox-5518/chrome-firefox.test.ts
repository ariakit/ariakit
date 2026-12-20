import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("pressing escape closes the popover", async () => {
  await expect.element(page.getByRole("listbox")).toBeVisible();
  await expect.element(page.getByRole("combobox")).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
});
