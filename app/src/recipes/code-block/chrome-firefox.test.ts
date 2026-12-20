import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("scrolls long lines with the keyboard", async () => {
  // A narrow viewport makes the longest line overflow the block.
  await page.viewport(320, 600);
  const code = page.getByRole("region", { name: "Counter component" });
  await expect
    .poll(() => code.element().scrollWidth > code.element().clientWidth)
    .toBe(true);
  // The code is the first tab stop of the page.
  await userEvent.tab();
  await expect.element(code).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.poll(() => code.element().scrollLeft).toBeGreaterThan(0);
});
