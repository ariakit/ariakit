import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";

const getBackground = (button: Locator) =>
  getComputedStyle(button.element()).backgroundColor;

test("paints the surface while pressed", async () => {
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

test("shows the hover state on a pressed toggle", async () => {
  const shuffle = page.getByRole("button", { name: "Shuffle" });
  const pressed = getBackground(shuffle);
  await hoverOver(shuffle);
  await expect.poll(() => getBackground(shuffle)).not.toBe(pressed);
});

test("scales a pressed toggle while pressed", async () => {
  const shuffle = page.getByRole("button", { name: "Shuffle" });
  await expect.element(shuffle).toHaveAttribute("aria-pressed", "true");
  await hoverOver(shuffle);
  await userEvent.pointer({ target: shuffle, keys: "[MouseLeft>]" });
  // A press turns the toggle off, so it isn't settled like a current link,
  // which keeps its full size.
  await expect
    .poll(() => getComputedStyle(shuffle.element()).scale)
    .not.toBe("none");
  await userEvent.pointer("[/MouseLeft]");
  await expect.element(shuffle).toHaveAttribute("aria-pressed", "false");
});

test("shows how each toggle changes the next track", async () => {
  const shuffle = page.getByRole("button", { name: "Shuffle" });
  const repeat = page.getByRole("button", { name: "Repeat" });
  const next = page.getByRole("button", { name: "Next" });
  await expect.element(page.getByText("Next: Glass Garden")).toBeVisible();
  await shuffle.click();
  await expect.element(page.getByText("Next: Slow Harbor")).toBeVisible();
  await next.click();
  await next.click();
  await expect.element(page.getByText("End of the queue")).toBeVisible();
  await expect.element(next).toHaveAttribute("aria-disabled", "true");
  await repeat.click();
  await expect.element(page.getByText("Next: Paper Lanterns")).toBeVisible();
  await expect.element(next).not.toHaveAttribute("aria-disabled");
});
