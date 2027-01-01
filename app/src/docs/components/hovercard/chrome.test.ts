import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";

const anchor = page.getByRole("link", { name: "@ariakit.com" });
const hovercard = page.getByRole("dialog", { name: "Ariakit" });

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
