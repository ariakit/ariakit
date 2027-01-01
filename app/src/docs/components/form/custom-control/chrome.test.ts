import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const select = page.getByRole("combobox", { name: "Favorite fruit" });
const error = page.getByRole("alert");

test("shows the error on submit and moves focus to the control", async () => {
  await expect.element(select).toHaveTextContent("Select a fruit");
  await page.getByRole("button", { name: "Send" }).click();
  await expect.element(select).toHaveFocus();
  await expect.element(select).toHaveAttribute("aria-invalid", "true");
  await expect.element(error).toMatchTextContent(/select an item/);
  await userEvent.keyboard("{ArrowDown}");
  await page.getByRole("option", { name: "Grape" }).click();
  await expect.element(select).toHaveTextContent("Grape");
  await expect.element(select).toHaveAttribute("aria-invalid", "false");
  await expect.element(error).toHaveTextContent("");
});

test("shows no error while the list is open", async () => {
  await select.click();
  await expect.element(page.getByRole("listbox")).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
  await expect.element(select).toHaveAttribute("aria-invalid", "false");
  await expect.element(error).toHaveTextContent("");
});
