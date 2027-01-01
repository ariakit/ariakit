import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const button = page.getByRole("button", { name: "Clear formatting" });
const select = page.getByRole("combobox", { name: "Alignment" });
const input = page.getByRole("textbox", { name: "Font size" });

test("moves from a button to a select and a text field", async () => {
  await userEvent.tab();
  await expect.element(button).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(select).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(select).toHaveFocus();
});

test("replaces the text of the field and stays in it until its start", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{ArrowRight}{ArrowRight}20");
  await expect.element(input).toHaveValue("20");
  await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(select).toHaveFocus();
});
