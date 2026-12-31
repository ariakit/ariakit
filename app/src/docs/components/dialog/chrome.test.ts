import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const disclosure = page.getByRole("button", { name: "Show modal" });
const dialog = page.getByRole("dialog", { name: "Success" });
const dismiss = dialog.getByRole("button", { name: "OK" });

test("starts closed and opens with its name and description", async () => {
  await expect.element(disclosure).toBeVisible();
  await expect.element(dialog).not.toBeInTheDocument();
  await disclosure.click();
  await expect.element(dialog).toBeVisible();
  await expect
    .element(dialog)
    .toHaveAccessibleDescription(/successfully processed/);
  await expect.element(dismiss).toHaveFocus();
});

test("opens and closes with the keyboard", async () => {
  await userEvent.tab();
  await expect.element(disclosure).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(dismiss).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(disclosure).toHaveFocus();
});

test("closes on Escape and moves focus back to the button", async () => {
  await disclosure.click();
  await expect.element(dismiss).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(disclosure).toHaveFocus();
});

test("closes on a click outside", async () => {
  await disclosure.click();
  await expect.element(dialog).toBeVisible();
  await userEvent.pointer({ coords: { x: 8, y: 8 }, keys: "[MouseLeft]" });
  await expect.element(dialog).not.toBeInTheDocument();
});
