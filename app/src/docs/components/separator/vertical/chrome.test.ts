import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("draws a vertical line", async () => {
  const separator = page.getByRole("separator");
  await expect
    .element(separator)
    .toHaveAttribute("aria-orientation", "vertical");
  const { width, height } = getBox(separator);
  expect(width).toBe(1);
  expect(height).toBeGreaterThan(10);
});
