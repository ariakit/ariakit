import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";

const getBackground = (button: Locator) =>
  getComputedStyle(button.element()).backgroundColor;

test("paints the selected layer color while pressed", async () => {
  const shuffle = page.getByRole("button", { name: "Shuffle" });
  const repeat = page.getByRole("button", { name: "Repeat" });
  await expect.element(shuffle).toHaveAttribute("aria-pressed", "true");
  await expect.element(repeat).toHaveAttribute("aria-pressed", "false");
  const pressed = getBackground(shuffle);
  const unpressed = getBackground(repeat);
  expect(pressed).not.toBe(unpressed);
  await repeat.click();
  // The pointer would keep the hover state on the button.
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect.element(repeat).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => getBackground(repeat)).toBe(pressed);
  await repeat.click();
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect.element(repeat).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => getBackground(repeat)).toBe(unpressed);
});
