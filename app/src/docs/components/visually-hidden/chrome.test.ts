import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("names the button with text that takes no space", async () => {
  const button = page.getByRole("button", { name: "Undo", exact: true });
  await expect.element(button).toBeVisible();
  const text = button.getByText("Undo");
  const { width, height } = text.element().getBoundingClientRect();
  expect(width).toBe(1);
  expect(height).toBe(1);
  await expect.element(text).toHaveStyle({ clipPath: "inset(50%)" });
});
