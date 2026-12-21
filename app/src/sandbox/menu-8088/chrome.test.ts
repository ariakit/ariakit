import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/8088
test("moves the menu to the button that opens it again", async () => {
  const formattingMenu = page.getByRole("menu", { name: "Formatting" });

  const formatting = page.getByRole("button", { name: "Formatting" });
  const quickFormat = page.getByRole("button", { name: "Quick format" });

  await formatting.click();
  await expect.element(formattingMenu).toBeVisible();
  await formatting.click();
  await expect.element(page.getByText("Menu: closed")).toBeInTheDocument();

  await quickFormat.click();

  await expect
    .element(page.getByRole("menu", { name: "Quick format" }))
    .toBeVisible();
  await expect.element(quickFormat).toHaveAttribute("aria-expanded", "true");
  await expect.element(formatting).toHaveAttribute("aria-expanded", "false");

  await quickFormat.click();
  await expect.element(page.getByText("Menu: closed")).toBeInTheDocument();

  await formatting.click();

  await expect.element(formattingMenu).toBeVisible();
  await expect.element(formatting).toHaveAttribute("aria-expanded", "true");
  await expect.element(quickFormat).toHaveAttribute("aria-expanded", "false");
});

function getLeft(locator: Locator) {
  return locator.element().getBoundingClientRect().x;
}

// Menu buttons that share a store and receive inline ref callbacks re-attach
// their refs when the owner re-renders on open. The button that opened the menu
// must keep it, and the menu must open under that button.
// https://github.com/ariakit/ariakit/issues/8088
test("keeps the menu on the second button when it opens the menu", async () => {
  const formatting = page.getByRole("button", { name: "Formatting" });
  const quickFormat = page.getByRole("button", { name: "Quick format" });

  await quickFormat.click();

  await expect.element(page.getByText("Menu: open")).toBeVisible();
  // The buttons are far apart, so the menu's left edge shows which button
  // anchors it. The popover rounds its position to device pixels.
  const quickFormatLeft = getLeft(quickFormat);
  await expect
    .poll(() => Math.abs(getLeft(page.getByRole("menu")) - quickFormatLeft))
    .toBeLessThanOrEqual(1);
  await expect
    .element(page.getByRole("menu", { name: "Quick format" }))
    .toBeVisible();
  await expect.element(quickFormat).toHaveAttribute("aria-expanded", "true");
  await expect.element(formatting).toHaveAttribute("aria-expanded", "false");
});
