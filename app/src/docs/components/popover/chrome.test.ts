import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const disclosure = page.getByRole("button", { name: "View invite" });
const popover = page.getByRole("dialog", { name: "Team meeting" });
const dismiss = popover.getByRole("button", { name: "Accept" });

test("starts closed and opens with its name and description", async () => {
  await expect.element(disclosure).toHaveAttribute("aria-haspopup", "dialog");
  await expect.element(disclosure).toHaveAttribute("aria-expanded", "false");
  await expect.element(popover).not.toBeInTheDocument();
  await disclosure.click();
  await expect.element(popover).toBeVisible();
  await expect
    .element(popover)
    .toHaveAccessibleDescription(/what we have achieved/);
  await expect.element(disclosure).toHaveAttribute("aria-expanded", "true");
  await expect.element(dismiss).toHaveFocus();
});

test("opens and closes with the keyboard", async () => {
  await userEvent.tab();
  await expect.element(disclosure).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(dismiss).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(popover).not.toBeInTheDocument();
  await expect.element(disclosure).toHaveFocus();
});

test("closes on Escape and moves focus back to the button", async () => {
  await disclosure.click();
  await expect.element(dismiss).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(popover).not.toBeInTheDocument();
  await expect.element(disclosure).toHaveFocus();
});

test("keeps the Tab order between the button and the popover", async () => {
  await disclosure.click();
  await expect.element(dismiss).toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect.element(disclosure).toHaveFocus();
  await expect.element(popover).toHaveAttribute("data-open");
  await userEvent.tab();
  await expect.element(dismiss).toHaveFocus();
});

test("closes on a click outside", async () => {
  await disclosure.click();
  await expect.element(popover).toBeVisible();
  await userEvent.pointer({ coords: { x: 8, y: 8 }, keys: "[MouseLeft]" });
  await expect.element(popover).not.toBeInTheDocument();
});
