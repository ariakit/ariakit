import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";

const getBackground = (button: Locator) =>
  getComputedStyle(button.element()).backgroundColor;

test("paints each toggle in its own color while pressed", async () => {
  const like = page.getByRole("button", { name: "Like" });
  const repost = page.getByRole("button", { name: "Repost" });
  const save = page.getByRole("button", { name: "Save" });
  await expect.element(like).toHaveAttribute("aria-pressed", "true");
  await expect.element(repost).toHaveAttribute("aria-pressed", "false");
  await expect.element(save).toHaveAttribute("aria-pressed", "true");
  const unpressed = getBackground(repost);
  const likeColor = getBackground(like);
  const saveColor = getBackground(save);
  expect(new Set([unpressed, likeColor, saveColor]).size).toBe(3);
  await repost.click();
  // The pointer would keep the hover state on the button.
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect.element(repost).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => getBackground(repost)).not.toBe(unpressed);
  await repost.click();
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect.element(repost).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => getBackground(repost)).toBe(unpressed);
});

test("changes the count and keeps the name", async () => {
  const like = page.getByRole("button", { name: "Like", exact: true });
  await expect.element(like).toHaveTextContent("129");
  await expect.element(like).toHaveAttribute("aria-description", "129 people");
  await like.click();
  await expect.element(like).toHaveAttribute("aria-pressed", "false");
  await expect.element(like).toHaveTextContent("128");
  await expect.element(like).toHaveAttribute("aria-description", "128 people");
});
