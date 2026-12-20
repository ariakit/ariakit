import { expect } from "vitest";
import { userEvent, commands } from "vitest/browser";
import type { Locator } from "vitest/browser";

/** The default show and hide timeout. Nothing shows a pending show or hide. */
export const hoverTimeout = 500;

/** Returns the vertical center of the element in the viewport. */
export function getCenterY(locator: Locator) {
  const box = locator.element().getBoundingClientRect();
  return box.y + box.height / 2;
}

/**
 * Turns the mouse wheel by the distance that moves `target` under the mouse,
 * which rests on `current`.
 */
export async function wheelTo(current: Locator, target: Locator) {
  const distance = getCenterY(target) - getCenterY(current);
  await commands.wheel(0, distance);
}

interface WheelInFrameParams {
  above: Locator;
  below: Locator;
  frame: Locator;
}

/**
 * Moves the mouse from the gap between two links at the edge of a list into the
 * frame that the list touches. Then turns the wheel over the frame, which can't
 * scroll, so the page scrolls the lower link under the point where the mouse
 * left the page.
 */
export async function wheelInFrame({
  above,
  below,
  frame,
}: WheelInFrameParams) {
  const aboveBox = above.element().getBoundingClientRect();
  const belowBox = below.element().getBoundingClientRect();
  const frameBox = frame.element().getBoundingClientRect();
  const gapY = (aboveBox.y + aboveBox.height + belowBox.y) / 2;
  await userEvent.pointer({
    coords: { x: aboveBox.x + aboveBox.width - 2, y: gapY },
  });
  // One move takes the mouse into the frame, so the page's last mouse move
  // stays at the gap.
  await userEvent.pointer({ coords: { x: frameBox.x + 40, y: gapY } });
  await commands.wheel(0, getCenterY(below) - gapY);
  await expect.poll(() => Math.abs(getCenterY(below) - gapY)).toBeLessThan(1);
}
