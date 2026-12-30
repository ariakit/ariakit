import type { Locator } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

export function getCenter(locator: Locator) {
  const box = getBox(locator);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

export function getLeft(locator: Locator) {
  return getBox(locator).x;
}

/** The names of the tabs of a tab list, in the order of the page. */
export function getTabNames(list: Locator) {
  return list
    .getByRole("tab")
    .elements()
    .map((tab) => tab.textContent);
}
