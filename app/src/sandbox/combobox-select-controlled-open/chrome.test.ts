import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("popover can be toggled", async () => {
  await expect.element(page.getByRole("listbox")).toBeVisible();
  await page.getByRole("combobox").click();
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
  await page.getByRole("combobox").click();
  await expect.element(page.getByRole("listbox")).toBeVisible();
});
