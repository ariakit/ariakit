import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const button = page.getByRole("button", { name: "Add block" });
const menu = page.getByRole("dialog", { name: "Add block" });
const input = page.getByRole("combobox", { name: "Search blocks" });
const options = page.getByRole("option");

test("filters the items while the field keeps the focus", async () => {
  await button.click();
  await expect.element(input).toHaveFocus();
  await expect.element(options).toHaveLength(7);
  await userEvent.keyboard("qu");
  await expect.element(options).toHaveLength(1);
  await expect.element(options).toHaveTextContent("Quote");
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(menu).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});

test("says that nothing matches, and clears the text on close", async () => {
  await button.click();
  await userEvent.keyboard("x");
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("No blocks found");
  await expect.element(menu).toMatchTextContent(/^No blocks found/);
  await userEvent.keyboard("{Escape}");
  await expect.element(menu).not.toBeInTheDocument();
  await button.click();
  await expect.element(input).toHaveValue("");
  await expect.element(options).toHaveLength(7);
});
