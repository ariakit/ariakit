import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const disclosure = page.getByRole("button", { name: "What are vegetables?" });
const content = page.getByText(/^Vegetables are parts of plants/);

test("starts closed, and opens and closes on click", async () => {
  await expect.element(disclosure).toHaveAttribute("aria-expanded", "false");
  await expect.element(content).not.toBeVisible();
  await disclosure.click();
  await expect.element(disclosure).toHaveAttribute("aria-expanded", "true");
  await expect.element(content).toBeVisible();
  await disclosure.click();
  await expect.element(disclosure).toHaveAttribute("aria-expanded", "false");
  await expect.element(content).not.toBeVisible();
});

test("opens with Enter and closes with Space, and keeps the focus", async () => {
  await userEvent.tab();
  await expect.element(disclosure).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(content).toBeVisible();
  await expect.element(disclosure).toHaveFocus();
  await userEvent.keyboard(" ");
  await expect.element(content).not.toBeVisible();
  await expect.element(disclosure).toHaveFocus();
});
