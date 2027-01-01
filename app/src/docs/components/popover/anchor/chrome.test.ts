import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("opens below the field and the button together", async () => {
  const input = page.getByRole("textbox", { name: "Search files" });
  const button = page.getByRole("button", { name: "Filters" });
  const popover = page.getByRole("dialog", { name: "Filters" });
  await button.click();
  await expect.element(popover).toBeVisible();
  // The popover rounds its position to whole pixels.
  const getOffset = (side: "left" | "right", element: Locator) =>
    Math.abs(getBox(popover)[side] - getBox(element)[side]);
  await expect.poll(() => getOffset("left", input)).toBeLessThan(1);
  await expect.poll(() => getOffset("right", button)).toBeLessThan(1);
  expect(getBox(popover).top).toBeGreaterThan(getBox(input).bottom);
});
