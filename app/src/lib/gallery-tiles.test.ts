/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import type { AppExample } from "./app.ts";
import {
  formatGalleryNumber,
  GALLERY_COLUMNS,
  GALLERY_STEPS,
  getGalleryTileStyle,
  getGalleryTiles,
} from "./gallery-tiles.ts";

function getExample(previewId: string, example?: Partial<AppExample>) {
  return { previewId, title: previewId, tile: true, ...example };
}

/** Returns examples with these widths in rem. Without one, it is `null`. */
function getExamples(widths: Array<number | null>) {
  return widths.map((width, index) =>
    getExample(
      `${index}`,
      width == null ? undefined : { width: `${width}rem` },
    ),
  );
}

/** Returns the spans of the tiles at a step, with the tiles of each row. */
function getRows(examples: AppExample[], step: (typeof GALLERY_STEPS)[number]) {
  const rows: number[][] = [];
  let free = 0;
  for (const tile of getGalleryTiles(examples).values()) {
    const span = tile.spans.get(step) ?? 0;
    if (free === 0) {
      rows.push([]);
      free = GALLERY_COLUMNS;
    }
    rows.at(-1)?.push(span);
    free -= span;
  }
  expect(free).toBe(0);
  return rows;
}

test("gives equal columns to examples that say no width", () => {
  const examples = getExamples([null, null, null, null, null, null]);
  expect(getRows(examples, 54)).toEqual([
    [6, 6],
    [6, 6],
    [6, 6],
  ]);
  expect(getRows(examples, 90)).toEqual([
    [4, 4, 4],
    [4, 4, 4],
  ]);
});

test("keeps three cards out of a row that only fits three buttons", () => {
  // Each tile would get 27rem, so a card of 24rem would touch its edges.
  const cards = getExamples([null, null, null]);
  const buttons = getExamples([8, 12, 20]);
  expect(getRows(buttons, 81)).toEqual([[4, 4, 4]]);
  expect(getRows(cards, 81)).not.toContainEqual([4, 4, 4]);
  expect(getRows(cards, 90)).toEqual([[4, 4, 4]]);
});

test("puts fewer examples in a row when they need more room", () => {
  const small = getExamples([20, 20, 20, 20, 20, 20]);
  const cards = getExamples([28, 28, 28, 28, 28, 28]);
  expect(getRows(small, 81)).toHaveLength(2);
  expect(getRows(cards, 81)).toEqual([
    [6, 6],
    [6, 6],
    [6, 6],
  ]);
});

test("gives a wide example more columns than the one beside it", () => {
  const rows = getRows(getExamples([44, 24]), 81);
  expect(rows).toEqual([[7, 5]]);
});

test("leaves no example alone in a row when another plan avoids it", () => {
  // In order, three fit in the first row, which would leave the last one alone.
  const rows = getRows(getExamples([null, null, null, null]), 90);
  expect(rows).toEqual([
    [6, 6],
    [6, 6],
  ]);
});

test("makes an example a little narrower rather than alone in its row", () => {
  // Each tile gets 27rem, which is enough for 26rem, but not for 30rem.
  expect(getRows(getExamples([26, 26]), 54)).toEqual([[6, 6]]);
  expect(getRows(getExamples([30, 30]), 54)).toEqual([[12], [12]]);
});

test("makes no example narrower to fit a third one in the row", () => {
  // Each tile would get 30rem, which is 2rem less than it needs.
  expect(getRows(getExamples([26, 26, 26, 26]), 90)).toEqual([
    [6, 6],
    [6, 6],
  ]);
  expect(getRows(getExamples([26, 26, 26]), 108)).toEqual([[4, 4, 4]]);
});

test("gives a whole row to an example that fills a page", () => {
  const examples = [
    getExample("a"),
    getExample("page", { fullscreen: true }),
    getExample("b"),
    getExample("c"),
  ];
  expect(getRows(examples, 126)).toEqual([[12], [12], [6, 6]]);
});

test("fills every row, and keeps each tile wide enough for its bar", () => {
  const widths = [null, 44, 26, 28, null, 56, 24, 36, 30, null, 52, 26, 28];
  for (let count = 1; count <= widths.length; count++) {
    const examples = getExamples(widths.slice(0, count));
    for (const step of GALLERY_STEPS) {
      for (const row of getRows(examples, step)) {
        expect(row.reduce((sum, span) => sum + span, 0)).toBe(GALLERY_COLUMNS);
        for (const span of row) {
          expect((span * step) / GALLERY_COLUMNS).toBeGreaterThanOrEqual(27);
        }
      }
    }
  }
});

test("numbers the tiles in page order and leaves out other examples", () => {
  const tiles = getGalleryTiles([
    getExample("card", { tile: false }),
    getExample("a"),
    getExample("b"),
  ]);
  expect([...tiles.keys()]).toEqual(["a", "b"]);
  expect(tiles.get("a")?.number).toBe(1);
  expect(tiles.get("b")?.number).toBe(2);
});

test("resizes the previews that have room to show a change", () => {
  const tiles = getGalleryTiles([
    getExample("none"),
    getExample("narrow", { width: "35rem" }),
    getExample("wide", { width: "36rem" }),
    getExample("page", { fullscreen: true }),
  ]);
  const resizable = [...tiles].map(([id, tile]) => [id, tile.resizable]);
  expect(Object.fromEntries(resizable)).toEqual({
    none: false,
    narrow: false,
    wide: true,
    page: true,
  });
});

test("writes the place of a tile for the page", () => {
  const tile = getGalleryTiles([getExample("a")]).get("a");
  const style = getGalleryTileStyle(tile);
  expect(style).toEqual(
    Object.fromEntries(
      GALLERY_STEPS.map((step) => [`--tile-span-${step}`, "12"]),
    ),
  );
  expect(getGalleryTileStyle()).toBeUndefined();
});

test("has the same steps as the styles", () => {
  const file = join(import.meta.dirname, "../styles/gallery.css");
  const styles = readFileSync(file, "utf8");
  const steps = styles.matchAll(
    /width >= ([\d.]+)rem\) \{\s*--tile-step: (\d+);/g,
  );
  const sizes = Array.from(steps, ([, width, step]) => [
    Number(step),
    Number(width),
  ]);
  // The shell has 26rem beside the grid. The lines are around and between the
  // narrowest tiles of the step.
  expect(sizes).toEqual(
    GALLERY_STEPS.map((step) => [
      step,
      26 + step + (Math.floor(step / 27) + 1) / 16,
    ]),
  );
  for (const step of GALLERY_STEPS) {
    expect(styles).toContain(`var(--tile-span-${step}, 12) *`);
  }
});

test("writes the number of an example with two digits", () => {
  expect(formatGalleryNumber(2)).toBe("02");
  expect(formatGalleryNumber(12)).toBe("12");
});
