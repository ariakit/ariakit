import type { Locator } from "vitest/browser";
import { userEvent } from "vitest/browser";

interface Point {
  x: number;
  y: number;
}

export function center(locator: Locator): Point {
  const box = locator.element().getBoundingClientRect();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * Moves the pointer from its current position through the points between two
 * controls. A single move to the destination skips any hover targets along the
 * way.
 */
export async function movePointer(from: Point, to: Point, steps: number) {
  const moves = Array.from({ length: steps }, (_, index) => {
    const progress = (index + 1) / steps;
    const x = from.x + (to.x - from.x) * progress;
    const y = from.y + (to.y - from.y) * progress;
    return { coords: { x, y } };
  });
  await userEvent.pointer(moves);
}
