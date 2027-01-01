import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("renders a span, and a link with the class names of the tag", async () => {
  const text = page.getByText("MIT License");
  const link = page.getByRole("link", { name: "GitHub" });
  await expect.element(text).toBeVisible();
  await expect.element(link).toBeVisible();
  expect(text.element().tagName).toBe("SPAN");
  await expect.element(link).toHaveClass(...text.element().classList);
  await userEvent.tab();
  await expect.element(link).toHaveFocus();
});
