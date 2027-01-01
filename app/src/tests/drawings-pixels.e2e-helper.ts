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
import { PNG } from "pngjs";

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

type Color = readonly [red: number, green: number, blue: number];

/** Reads the colors in a box of the window, one row after the other. */
export async function readPixels(page: Page, box: Box) {
  const { width, height, data } = PNG.sync.read(
    await page.screenshot({
      clip: {
        x: Math.round(box.x),
        y: Math.round(box.y),
        width: Math.round(box.width),
        height: Math.round(box.height),
      },
    }),
  );
  return Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x): Color => {
      const index = (y * width + x) * 4;
      return [data[index] ?? 0, data[index + 1] ?? 0, data[index + 2] ?? 0];
    }),
  );
}

/** Reads the colors behind a text, without its letters. */
export async function readPixelsBehind(page: Page, text: Locator) {
  await text.evaluate((element: HTMLElement) => {
    element.style.setProperty("color", "transparent", "important");
  });
  const box = await text.boundingBox();
  if (!box) throw new Error("Missing box");
  // Leave out the ends of the box, where there are no letters. A patch behind
  // the text has round corners there.
  const rows = await readPixels(page, {
    x: box.x + 4,
    y: box.y + box.height / 4,
    width: box.width - 8,
    height: box.height / 2,
  });
  return rows.flat();
}
