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

/**
 * Checks that each line of a screen reader has as much room as it takes, also
 * before it shows, so nothing moves when it comes in, and that no line is cut
 * off.
 */
export async function expectRoomForHeard(figure: Locator, count: number) {
  const lines = await figure
    .locator("[data-heard]:visible")
    .evaluateAll((lines) =>
      lines.map((line) => {
        const room = line.parentElement?.querySelector("[aria-hidden]");
        const box = line.getBoundingClientRect();
        // A long line also makes the elements around it wider, up to the
        // figure, whose box cuts it off.
        const figure = line.closest("figure")?.getBoundingClientRect();
        return {
          text: line.textContent,
          height: box.height,
          // A line without room fails.
          room: room?.getBoundingClientRect().height ?? 0,
          cut: box.right - (figure?.right ?? 0),
        };
      }),
    );
  expect(lines).toHaveLength(count);
  for (const { text, height, room, cut } of lines) {
    expect(height, text).toBe(room);
    expect(cut, text).toBeLessThanOrEqual(0);
  }
}
