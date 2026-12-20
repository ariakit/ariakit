import type { Locator } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

export const ringColor = "rgb(59, 130, 246)";

/**
 * Returns the distance between the left edge of the popup and the left edge of
 * its arrow.
 */
export function getArrowLeftInset(popup: Locator) {
  const popupBox = getBox(popup);
  const arrowBox = getBox(popup.getByCss(".arrow"));
  return arrowBox.x - popupBox.x;
}

/**
 * Returns the horizontal extent of each rounded end of a pill. A pill wider
 * than it is tall ends in semicircles with a radius of half its height, so its
 * top and bottom sides are straight only between those ends.
 */
export function getPillRadius(tooltip: Locator) {
  const box = getBox(tooltip);
  return box.height / 2;
}
