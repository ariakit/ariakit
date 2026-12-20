import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("shows and hides the select with pointer input", async () => {
  const select = page.getByRole("combobox", { name: "Favorite fruit" });

  await select.click();
  await expect.element(page.getByRole("listbox")).toBeVisible();
  await expect.element(select).toHaveFocus();

  await userEvent.pointer({ coords: { x: 10, y: 10 }, keys: "[MouseLeft]" });
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
  await expect.element(select).not.toHaveFocus();

  await select.click({ delay: 20 });
  await expect.element(page.getByRole("listbox")).toBeVisible();
  await expect.element(select).toHaveFocus();
});
