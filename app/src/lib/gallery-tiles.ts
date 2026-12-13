/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type {
  AppExample,
  AppGalleryColumns,
  AppGalleryTile,
  AppHeading,
} from "./app.ts";

/** The column counts of the gallery grid that have more than one column. */
export const GALLERY_COLUMNS = [2, 3, 4] as const satisfies AppGalleryColumns[];

// Whether the example takes a whole row, so it ends a run of tiles.
function isRowExample(example: AppExample) {
  return !!example.wide || !!example.fullscreen;
}

/**
 * Returns the number and the place of each tile in the gallery grid, by preview
 * id, for each column count. A tile that takes a row spans all columns, and the
 * last tile of a run between them spans the columns left in its row, so no row
 * has a hole. A container query picks the column count of the gallery, so the
 * grid and its tile map in the table of contents lay out with no script.
 * Examples outside the grid get no tile.
 */
export function getGalleryTiles(examples: AppExample[]) {
  const entries = examples
    .filter((example) => example.tile)
    .map((example, index) => {
      const tile: AppGalleryTile = {
        number: index + 1,
        spans: { 2: 1, 3: 1, 4: 1 },
        columns: { 2: 1, 3: 1, 4: 1 },
      };
      return { example, tile };
    });
  for (const columns of GALLERY_COLUMNS) {
    let run: AppGalleryTile[] = [];
    const flush = () => {
      const rest = run.length % columns;
      for (const [index, tile] of run.entries()) {
        const last = index === run.length - 1;
        tile.spans[columns] = last && rest ? columns - rest + 1 : 1;
        tile.columns[columns] = (index % columns) + 1;
      }
      run = [];
    };
    for (const { example, tile } of entries) {
      if (!isRowExample(example)) {
        run.push(tile);
        continue;
      }
      flush();
      tile.spans[columns] = columns;
      tile.columns[columns] = 1;
    }
    flush();
  }
  return new Map(entries.map(({ example, tile }) => [example.previewId, tile]));
}

/**
 * Returns the custom properties that place a tile, or its link in the tile map,
 * for each column count: `--tile-span-<columns>` and `--tile-column-<columns>`.
 */
export function getGalleryTileStyle(tile?: AppGalleryTile) {
  if (!tile) return;
  const style: Record<string, string> = {};
  for (const columns of GALLERY_COLUMNS) {
    style[`--tile-span-${columns}`] = String(tile.spans[columns]);
    style[`--tile-column-${columns}`] = String(tile.columns[columns]);
  }
  return style;
}

/**
 * Returns the column counts at which each tile shares the row of the current
 * tile, as tokens such as `2 3`, by tile. The current tile and the tiles in
 * other rows have no entry. Pass the tiles of one gallery in order. A row
 * starts at each tile in the first column.
 */
export function getGalleryTileCurrentRows(
  tiles: AppGalleryTile[],
  current: AppGalleryTile,
) {
  const tokens = new Map<AppGalleryTile, string[]>();
  for (const columns of GALLERY_COLUMNS) {
    const rows = new Map<AppGalleryTile, number>();
    let row = -1;
    for (const tile of tiles) {
      if (tile.columns[columns] === 1) {
        row += 1;
      }
      rows.set(tile, row);
    }
    const currentRow = rows.get(current);
    for (const [tile, tileRow] of rows) {
      if (tile === current) continue;
      if (tileRow !== currentRow) continue;
      const list = tokens.get(tile) ?? [];
      list.push(String(columns));
      tokens.set(tile, list);
    }
  }
  const result = new Map<AppGalleryTile, string>();
  for (const [tile, list] of tokens) {
    result.set(tile, list.join(" "));
  }
  return result;
}

/**
 * Returns whether the headings of the examples of a gallery make a tile map in
 * the table of contents. The map has no place for a card outside the grid, so
 * each example must be a tile.
 */
export function isGalleryTileMap(headings: AppHeading[]) {
  if (!headings.length) return false;
  return headings.every((heading) => heading.tile);
}

/** Returns the number of a tile with at least two digits, such as `01`. */
export function formatGalleryTileNumber(tile: AppGalleryTile) {
  return String(tile.number).padStart(2, "0");
}
