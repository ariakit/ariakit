import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";

const button = page.getByRole("button", { name: "Delete" });
const tooltip = page.getByRole("tooltip");

test("shows the reason on hover and on focus", async () => {
  await expect.element(button).toHaveAttribute("aria-disabled", "true");
  await hoverOver(button);
  await expect
    .element(tooltip)
    .toHaveTextContent("Only the owner can delete this file");
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect.element(tooltip).not.toBeInTheDocument();
  await userEvent.tab();
  await expect.element(button).toHaveFocus();
  await expect.element(tooltip).toBeVisible();
});

test("describes the button with the reason", async () => {
  await expect
    .element(button)
    .toHaveAccessibleDescription("Only the owner can delete this file");
});
