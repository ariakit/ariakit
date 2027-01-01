/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { AppExample, AppGalleryTile } from "./app.ts";

/** The columns of the gallery grid, which the tiles of a row share. */
export const GALLERY_COLUMNS = 12;

/**
 * The widths of the gallery, in rem, at which its rows change. The rows of a
 * step are planned for its width, so they fit in every gallery that is wider,
 * up to the next step. Below the first one, each tile takes a row. The styles
 * have the same steps. See the end of gallery.css.
 */
export const GALLERY_STEPS = [54, 60, 66, 72, 81, 90, 108, 126] as const;

/** The narrowest tile in a row with others, in rem. Its bar needs the room. */
const MIN_TILE_WIDTH = 27;

/**
 * The width of an example that doesn't say one, in rem. It's the width of most
 * cards. A smaller example, such as a button, says its width, so a card never
 * gets a tile that only fits a button.
 */
const DEFAULT_EXAMPLE_WIDTH = 24;

/**
 * The free space in the tile of an example, half of it at each side, in rem.
 */
const TILE_SPACE = 6;

/**
 * The narrowest example that people can resize, in rem. The layout of a
 * narrower one has little to show.
 */
const MIN_RESIZABLE_WIDTH = 36;

interface PlannedTile {
  /** The width at which the tile looks best, in rem. */
  width: number;
  /**
   * The narrowest width of the tile in a row of two, in rem. In a small window,
   * one tile in each row would be much too wide for most examples, so these
   * tiles can be as narrow as their examples. The padding of the tile then
   * makes the example a little narrower. The tiles of a longer row stay wide,
   * because they can also go in rows of two.
   */
  pairWidth: number;
  /** Whether the tile always takes a row, such as an app shell. */
  row: boolean;
}

function getExampleWidth(example: AppExample) {
  if (!example.width) return DEFAULT_EXAMPLE_WIDTH;
  return Number.parseFloat(example.width);
}

function getPlannedTile(example: AppExample): PlannedTile {
  const width = getExampleWidth(example);
  return {
    width: Math.max(MIN_TILE_WIDTH, width + TILE_SPACE),
    pairWidth: Math.max(MIN_TILE_WIDTH, width),
    row: !!example.fullscreen,
  };
}

/**
 * Returns the columns that each tile of a row spans, or nothing when the tiles
 * don't fit in the row. The tiles are equal when that gives each one its width,
 * so the lines between them continue from row to row. Otherwise, the free
 * columns go to the tiles that have the least of their width.
 */
function getRowSpans(row: PlannedTile[], galleryWidth: number) {
  if (row.length === 1) return [GALLERY_COLUMNS];
  if (row.some((tile) => tile.row)) return;
  const columnWidth = galleryWidth / GALLERY_COLUMNS;
  const equalSpan = GALLERY_COLUMNS / row.length;
  if (
    Number.isInteger(equalSpan) &&
    row.every((tile) => equalSpan * columnWidth >= tile.width)
  ) {
    return row.map(() => equalSpan);
  }
  const spans = row.map((tile) => {
    const minWidth = row.length > 2 ? tile.width : tile.pairWidth;
    return Math.ceil(minWidth / columnWidth);
  });
  let free = spans.reduce((rest, span) => rest - span, GALLERY_COLUMNS);
  if (free < 0) return;
  const getShare = (index: number) =>
    (spans[index] ?? 0) / (row[index]?.width ?? 1);
  for (; free > 0; free--) {
    let index = 0;
    for (let i = 1; i < row.length; i++) {
      if (getShare(i) < getShare(index)) {
        index = i;
      }
    }
    spans[index] = (spans[index] ?? 0) + 1;
  }
  return spans;
}

/**
 * Rates a tile by how far it is from the width at which it looks best. A tile
 * that is too narrow rates worse than one that is as much too wide.
 */
function getTileCost(tile: PlannedTile, width: number) {
  if (width < tile.width) return (3 * (tile.width / width - 1)) ** 2;
  return (width / tile.width - 1) ** 2;
}

/**
 * Splits the tiles into rows, in order, and returns the columns that each tile
 * spans. Of all the ways to do so, it picks the one in which the tiles are the
 * closest to their widths, as text layout picks the best line breaks of a
 * paragraph. So the last tile of a gallery rarely ends up alone in its row.
 */
function planTiles(tiles: PlannedTile[], galleryWidth: number) {
  interface Plan {
    cost: number;
    spans: number[];
  }
  // The best plan for the first tiles, by their number.
  const plans: Plan[] = [{ cost: 0, spans: [] }];
  for (let end = 1; end <= tiles.length; end++) {
    let best: Plan | undefined;
    for (let start = end - 1; start >= 0; start--) {
      const row = tiles.slice(start, end);
      const spans = getRowSpans(row, galleryWidth);
      // More tiles don't fit either.
      if (!spans) break;
      const plan = plans[start];
      if (!plan) break;
      const cost = row.reduce((sum, tile, index) => {
        // The width of a page that fills its tile doesn't count.
        if (tile.row) return sum;
        const width = ((spans[index] ?? 0) * galleryWidth) / GALLERY_COLUMNS;
        return sum + getTileCost(tile, width);
      }, plan.cost);
      if (best && best.cost <= cost) continue;
      best = { cost, spans: [...plan.spans, ...spans] };
    }
    if (best) {
      plans.push(best);
    }
  }
  return plans.at(-1)?.spans ?? [];
}

/**
 * Returns the number and the place of each tile in the gallery grid, by preview
 * id. Each example says in its `preview.json` how wide it looks best, and the
 * tiles of a row share its columns, so no row has a hole. The width of the
 * shell picks the step, so the grid lays out with no script. Examples outside
 * the grid get no tile.
 */
export function getGalleryTiles(examples: AppExample[]) {
  const tileExamples = examples.filter((example) => example.tile);
  const planned = tileExamples.map(getPlannedTile);
  const plans = GALLERY_STEPS.map(
    (step) => [step, planTiles(planned, step)] as const,
  );
  return new Map(
    tileExamples.map((example, index): [string, AppGalleryTile] => [
      example.previewId,
      {
        number: index + 1,
        spans: new Map(
          plans.map(([step, spans]) => [step, spans[index] ?? GALLERY_COLUMNS]),
        ),
        resizable:
          !!example.fullscreen ||
          getExampleWidth(example) >= MIN_RESIZABLE_WIDTH,
      },
    ]),
  );
}

/**
 * Returns the custom properties that place a tile at each step of the width of
 * the gallery: `--tile-span-<step>`.
 */
export function getGalleryTileStyle(tile?: AppGalleryTile) {
  if (!tile) return;
  return Object.fromEntries(
    Array.from(tile.spans, ([step, span]) => [
      `--tile-span-${step}`,
      String(span),
    ]),
  );
}

/** Returns the number of an example with at least two digits, such as `01`. */
export function formatGalleryNumber(number: number) {
  return String(number).padStart(2, "0");
}
