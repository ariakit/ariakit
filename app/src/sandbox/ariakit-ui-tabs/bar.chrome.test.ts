import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { examples } from "#app/test-utils/browser.ts";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

// The bar is decorative and hidden from assistive technology, so only its box
// can be queried. Every tab renders one, and only the selected tab shows it.
function getBar(tab: Locator) {
  return tab.getByCss(".ui-bar");
}

function getCenterOffset(bar: Locator, tab: Locator) {
  const marker = getBox(bar);
  const item = getBox(tab);
  return marker.x + marker.width / 2 - item.x - item.width / 2;
}

test(
  "positions a bar on either side of tabs with different surface effects",
  examples("Bar placement"),
  async () => {
    const list = page.getByRole("tablist", { name: "Bar placement" });
    const tabs = list.getByRole("tab");
    const first = tabs.first();
    const last = tabs.last();
    await expect.element(getBar(first)).toBeVisible();
    await expect.element(getBar(last)).not.toBeVisible();
    await page
      .getByRole("combobox", { name: "Tab bar distance" })
      .selectOptions("6px");
    await expect
      .poll(() => {
        const marker = getBox(getBar(first));
        const item = getBox(first);
        return marker.y - item.y - item.height;
      })
      .toBeCloseTo(6, 0);
    await last.click();
    await expect.element(last).toHaveAttribute("aria-selected", "true");
    await expect.element(getBar(last)).toBeVisible();
    await expect.element(getBar(first)).not.toBeVisible();
    await expect
      .poll(() => getCenterOffset(getBar(last), last))
      .toBeCloseTo(0, 0);
    await page
      .getByRole("combobox", { name: "Tab bar side" })
      .selectOptions("start");
    await expect
      .poll(() => {
        const box = getBox(getBar(last));
        return getBox(last).y - box.y - box.height;
      })
      .toBeCloseTo(6, 0);
    // An edge bar ends on the 12px frame padding edge, inside the root border
    // that the strip also covers.
    await page
      .getByRole("combobox", { name: "Tab bar distance" })
      .selectOptions("edge");
    await expect
      .poll(() => getBox(last).y - getBox(getBar(last)).y)
      .toBeCloseTo(12, 0);
    await expect
      .poll(() => getBox(getBar(last)).y - getBox(list).y)
      .toBeCloseTo(1, 0);
  },
);

test(
  "centers a bar in the frame padding below or above a tab",
  examples("Bar placement"),
  async () => {
    const list = page.getByRole("tablist", { name: "Bar placement" });
    const tab = list.getByRole("tab", { name: "Preview" });
    const bar = getBar(tab);
    await page
      .getByRole("combobox", { name: "Tab bar distance" })
      .selectOptions("halfway");
    for (const side of ["end", "start"]) {
      await page
        .getByRole("combobox", { name: "Tab bar side" })
        .selectOptions(side);
      // The bar and equal gaps on both sides of it fill the 12px frame padding.
      // The bar width depends on the lightness of the layer.
      await expect
        .poll(() => {
          const box = getBox(bar);
          const item = getBox(tab);
          const gap =
            side === "start"
              ? item.y - box.y - box.height
              : box.y - item.y - item.height;
          return gap * 2 + box.height;
        })
        .toBeCloseTo(12, 0);
    }
  },
);
