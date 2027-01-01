import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";

const button = page.getByRole("button", { name: "Bookmark" });
const tooltip = page.getByRole("tooltip", { name: "Bookmark" });

test("shows on hover and hides when the pointer leaves", async () => {
  await expect.element(tooltip).not.toBeInTheDocument();
  await hoverOver(button);
  await expect.element(tooltip).toBeVisible();
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect.element(tooltip).not.toBeInTheDocument();
});

test("shows on keyboard focus and hides on Escape", async () => {
  await userEvent.tab();
  await expect.element(button).toHaveFocus();
  await expect.element(tooltip).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(tooltip).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});
