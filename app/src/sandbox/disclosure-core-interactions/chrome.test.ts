import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("toggles disclosure with click, Enter, and Space", async () => {
  const disclosure = page.getByRole("button", { name: "What are vegetables?" });
  const content = page.getByText("Vegetables are parts of plants.");

  await expect.element(content).not.toBeVisible();
  await expect.element(disclosure).toHaveAttribute("aria-expanded", "false");

  await disclosure.click();
  await expect.element(content).toBeVisible();
  await expect.element(disclosure).toHaveAttribute("aria-expanded", "true");

  disclosure.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(content).not.toBeVisible();
  disclosure.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(content).toBeVisible();

  disclosure.element().focus();
  await userEvent.keyboard("{Space}");
  await expect.element(content).not.toBeVisible();
  disclosure.element().focus();
  await userEvent.keyboard("{Space}");
  await expect.element(content).toBeVisible();
});
