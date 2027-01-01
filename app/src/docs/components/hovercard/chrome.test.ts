import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";

const anchor = page.getByRole("link", { name: "@ariakit.com" });
const disclosure = page.getByRole("button", {
  name: "More details about @ariakit.com",
});
const hovercard = page.getByRole("dialog", { name: "Ariakit" });
const link = hovercard.getByRole("link", { name: "View on GitHub" });

test("opens on hover without moving the focus, and closes on Escape", async () => {
  await expect.element(hovercard).not.toBeInTheDocument();
  await userEvent.tab();
  await expect.element(anchor).toHaveFocus();
  await hoverOver(anchor);
  await expect.element(hovercard).toBeVisible();
  await expect.element(anchor).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(hovercard).not.toBeInTheDocument();
});

test("opens with the button that follows the link", async () => {
  // The button is only visually hidden, so it stays in the accessibility tree.
  await expect.element(disclosure).toHaveStyle({ width: "1px" });
  await userEvent.tab();
  await expect.element(anchor).toHaveFocus();
  await expect.element(disclosure).not.toHaveStyle({ width: "1px" });
  await userEvent.tab();
  await expect.element(disclosure).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(link).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(hovercard).not.toBeInTheDocument();
  await expect.element(anchor).toHaveFocus();
});
