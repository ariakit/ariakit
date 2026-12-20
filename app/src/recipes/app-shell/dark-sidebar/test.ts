import { beforeEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { addStyle } from "#app/test-utils/browser.ts";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

// A small header moves its side insets by half a step, which is 3.5px at the
// default shell size. The shell header and the main header must land on the
// same pixel, including with a larger browser font.
// https://github.com/ariakit/ariakit/issues/8179
describe("in a narrow main column", () => {
  beforeEach(() => page.viewport(700, 800));

  for (const rootSize of [16, 20, 24]) {
    test(`keeps the shell header and the main header on one edge at a ${rootSize}px root`, async () => {
      addStyle(`html { font-size: ${rootSize}px; }`);
      const toggle = page.getByRole("button", { name: "Toggle sidebar" });
      const filters = page.getByRole("radiogroup", { name: "Filter issues" });
      await expect.element(toggle).toBeVisible();
      await expect.element(filters).toBeVisible();
      // The sidebar width follows the root font size through a transition.
      await expect
        .poll(() => {
          const toggleBox = getBox(toggle);
          const filtersBox = getBox(filters);
          return filtersBox.x - toggleBox.x;
        })
        .toBe(0);
    });
  }
});
