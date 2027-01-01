/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Locator } from "@playwright/test";
import { expect } from "@playwright/test";
import { getLabels } from "./drawings.e2e-helper.ts";

/** Reads how far one end of an arrow is from an element. */
async function getDistance(arrow: Locator, end: "start" | "end", to: Locator) {
  const box = await to.boundingBox();
  const point = await arrow.evaluate((path, end) => {
    const d = path.getAttribute("d") ?? "";
    // The path starts with the line, and ends with the head of the arrow, whose
    // two lines end where the arrow ends.
    const text = end === "start" ? d.match(/^M([^A-Z]*)/)?.[1] : undefined;
    const [x = Number.NaN, y = Number.NaN] = (text ?? d.split("L").at(-1) ?? "")
      .split(" ")
      .map(Number);
    const origin = path.closest("svg")?.getBoundingClientRect();
    return origin && { x: origin.left + x, y: origin.top + y };
  }, end);
  if (!box || !point) return Number.POSITIVE_INFINITY;
  return Math.hypot(
    Math.max(box.x - point.x, 0, point.x - box.x - box.width),
    Math.max(box.y - point.y, 0, point.y - box.y - box.height),
  );
}

/**
 * Checks that a drawing has one arrow for each of these keys, which goes from
 * the element with the focus to the element that the key goes to.
 */
export async function expectArrows(
  figure: Locator,
  from: Locator,
  targets: Record<string, Locator>,
) {
  await expect(getLabels(figure)).toHaveText(Object.keys(targets));
  for (const [index, [key, target]] of Object.entries(targets).entries()) {
    const arrow = figure.locator("[aria-hidden] svg > path").nth(index);
    await expect
      .poll(() => getDistance(arrow, "start", from), {
        message: `the start of the arrow of ${key}`,
      })
      .toBeLessThan(8);
    await expect
      .poll(() => getDistance(arrow, "end", target), {
        message: `the end of the arrow of ${key}`,
      })
      .toBeLessThan(8);
  }
}

/** Reads the height of a drawing, which has to stay the same. */
export function getHeight(figure: Locator) {
  return figure.evaluate((element) => element.getBoundingClientRect().height);
}
