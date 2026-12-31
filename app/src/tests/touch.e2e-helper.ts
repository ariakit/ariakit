/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Locator, Page } from "@playwright/test";

interface Point {
  x: number;
  y: number;
}

export async function getCenter(locator: Locator): Promise<Point> {
  const box = await locator.boundingBox();
  if (!box) throw new Error("The element has no bounding box.");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

// Playwright can tap, but it cannot swipe, so the tests send touches through
// the Chrome DevTools Protocol. Chrome then scrolls as it would for a person.
async function openTouchscreen(page: Page) {
  const session = await page.context().newCDPSession(page);
  return {
    send: async (
      type: "touchStart" | "touchMove" | "touchEnd",
      touchPoints: Point[],
      timestamp?: number,
    ) => {
      await session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints,
        timestamp,
      });
    },
    [Symbol.asyncDispose]: () => session.detach(),
  };
}

interface SwipeParams {
  page: Page;
  from: Point;
  /**
   * How far the finger moves up, or down when it is negative. With a horizontal
   * swipe, how far it moves left, or right when it is negative.
   */
  distance: number;
  horizontal?: boolean;
  /**
   * Lifts the finger while it moves fast, so the page keeps scrolling.
   */
  fling?: boolean;
}

// Unless the swipe flings, the finger rests before it lifts, as the event
// timestamps tell Chrome, so the scroll stops with it. Chrome would take the
// next tap during a fling as a tap that stops the fling.
export async function swipe({
  page,
  from,
  distance,
  horizontal = false,
  fling = false,
}: SwipeParams) {
  const { x, y } = from;
  const getPoint = (moved: number) => {
    if (horizontal) return { x: x - moved, y };
    return { x, y: y - moved };
  };
  await using touchscreen = await openTouchscreen(page);
  const steps = 10;
  const stepTime = fling ? 0.008 : 0.016;
  const start = Date.now() / 1000;
  const moveEnd = start + steps * stepTime;
  const end = fling ? moveEnd : moveEnd + 0.3;
  await touchscreen.send("touchStart", [{ x, y }], start);
  for (let step = 1; step <= steps; step++) {
    const point = getPoint((distance * step) / steps);
    await touchscreen.send("touchMove", [point], start + step * stepTime);
  }
  if (!fling) {
    await touchscreen.send("touchMove", [getPoint(distance)], end);
  }
  await touchscreen.send("touchEnd", [], end);
}
