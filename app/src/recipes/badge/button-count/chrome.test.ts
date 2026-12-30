import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("adds and removes a vote without changing the button name", async () => {
  const button = page.getByRole("button", { name: "Upvote", exact: true });
  await expect.element(button).toHaveAttribute("aria-pressed", "false");
  await expect.element(button.getByText("9")).toBeVisible();
  await expect.element(button).toHaveAccessibleDescription("9 votes");

  await button.click();
  await expect.element(button).toHaveAttribute("aria-pressed", "true");
  await expect.element(button.getByText("10")).toBeVisible();
  await expect.element(button).toHaveAccessibleDescription("10 votes");

  await button.click();
  await expect.element(button).toHaveAttribute("aria-pressed", "false");
  await expect.element(button.getByText("9")).toBeVisible();
  await expect.element(button).toHaveAccessibleDescription("9 votes");
});
