import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const select = page.getByRole("combobox", { name: "Your favorite fruit" });
const input = page.getByRole("combobox", { name: "Search fruits" });
const options = page.getByRole("option");
const popover = page.getByRole("dialog", { name: "Your favorite fruit" });

test("filters the items and selects one", async () => {
  await expect.element(select).toHaveTextContent("Apple");
  await select.click();
  await expect.element(input).toHaveFocus();
  await expect.element(options).toHaveLength(7);
  await userEvent.keyboard("pl");
  await expect.element(options).toHaveLength(2);
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(page.getByRole("option", { name: "Plum" }));
  await userEvent.keyboard("{Enter}");
  await expect.element(select).toHaveTextContent("Plum");
  await expect.element(select).toHaveFocus();
});

test("keeps the value when nothing matches, and clears the text", async () => {
  await select.click();
  await userEvent.keyboard("x");
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("No fruits found");
  await expect.element(popover).toMatchTextContent(/^No fruits found/);
  await userEvent.keyboard("{Escape}");
  await expect.element(input).not.toBeInTheDocument();
  await expect.element(select).toHaveTextContent("Apple");
  await select.click();
  await expect.element(input).toHaveValue("");
  await expect.element(options).toHaveLength(7);
});
