import type { Locator } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

/**
 * Returns how much the widths of two new notes differ. The new notes have names
 * of the same length, so the last note has grown in when it is as wide as the
 * note before it.
 */
export function getGrowthGap(last: Locator, previous: Locator) {
  const lastBox = getBox(last);
  const previousBox = getBox(previous);
  return Math.abs(lastBox.width - previousBox.width);
}
