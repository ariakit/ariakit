import { expect, test } from "vitest";
import { examples, addStyle } from "#app/test-utils/browser.ts";
import { getBoxOffset, getItemsToScale } from "./browser.test-helper.ts";

// Firefox applies CSS zoom twice to the registered lengths that place the box,
// so this test runs in Chrome and Safari only.
// https://github.com/ariakit/ariakit/issues/8475

// https://github.com/ariakit/ariakit/issues/8489
test(
  "rests the selected box on the selected item under CSS zoom",
  examples(
    "Glider",
    "Scrolling",
    "Scrolling right to left",
    "Tabs",
    "Folder tabs",
    "Vertical navigation",
  ),
  async () => {
    addStyle("html { zoom: 2; }");
    for (const item of getItemsToScale()) {
      await item.click();
      // The boxes are measured in screen pixels, which are twice the CSS pixels
      // here, so the tolerance doubles too.
      await expect.poll(() => getBoxOffset(item)).toBeLessThan(1);
    }
  },
);
