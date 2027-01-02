import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("opens with the keyboard from the button next to the link", async () => {
  const anchor = page.getByRole("link", { name: "@ariakit.com" });
  const button = page.getByRole("button", {
    name: "More details about Ariakit",
  });
  const hovercard = page.getByRole("dialog", { name: "Ariakit" });
  await userEvent.tab();
  await expect.element(anchor).toHaveFocus();
  await userEvent.tab();
  await expect.element(button).toHaveFocus();
  // The smallest size that is easy to hit, and equal sides make a circle.
  const { width, height } = button.element().getBoundingClientRect();
  expect({ width, height }).toEqual({ width: 24, height: 24 });
  await userEvent.keyboard("{Enter}");
  await expect.element(hovercard).toBeVisible();
  await expect
    .element(hovercard.getByRole("link", { name: "View on GitHub" }))
    .toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(hovercard).not.toBeInTheDocument();
  await expect.element(anchor).toHaveFocus();
});
