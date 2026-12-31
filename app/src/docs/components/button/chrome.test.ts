import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("changes the label on click, Enter, and Space", async () => {
  const button = page.getByRole("button");
  await expect.element(button).toHaveTextContent("Follow");
  await button.click();
  await expect.element(button).toHaveTextContent("Unfollow");
  await userEvent.keyboard("{Enter}");
  await expect.element(button).toHaveTextContent("Follow");
  await userEvent.keyboard(" ");
  await expect.element(button).toHaveTextContent("Unfollow");
  await expect.element(button).toHaveFocus();
});
