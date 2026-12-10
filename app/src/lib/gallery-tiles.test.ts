/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { expect, test } from "vitest";
import type { AppExample } from "./app.ts";
import {
  formatGalleryTileNumber,
  getGalleryTileColumns,
  getGalleryTileStyle,
  getGalleryTiles,
  isGalleryTileMap,
} from "./gallery-tiles.ts";

function getExample(previewId: string, example?: Partial<AppExample>) {
  return { previewId, title: previewId, tile: true, ...example };
}

test("fills the last row of each run of tiles", () => {
  const tiles = getGalleryTiles([
    getExample("a"),
    getExample("b"),
    getExample("c"),
    getExample("wide", { wide: true }),
    getExample("d"),
    getExample("e"),
    getExample("page", { fullscreen: true }),
  ]);
  expect(Object.fromEntries(tiles)).toEqual({
    a: {
      number: 1,
      spans: { 2: 1, 3: 1, 4: 1 },
      columns: { 2: 1, 3: 1, 4: 1 },
    },
    b: {
      number: 2,
      spans: { 2: 1, 3: 1, 4: 1 },
      columns: { 2: 2, 3: 2, 4: 2 },
    },
    c: {
      number: 3,
      spans: { 2: 2, 3: 1, 4: 2 },
      columns: { 2: 1, 3: 3, 4: 3 },
    },
    wide: {
      number: 4,
      spans: { 2: 2, 3: 3, 4: 4 },
      columns: { 2: 1, 3: 1, 4: 1 },
    },
    d: {
      number: 5,
      spans: { 2: 1, 3: 1, 4: 1 },
      columns: { 2: 1, 3: 1, 4: 1 },
    },
    e: {
      number: 6,
      spans: { 2: 1, 3: 2, 4: 3 },
      columns: { 2: 2, 3: 2, 4: 2 },
    },
    page: {
      number: 7,
      spans: { 2: 2, 3: 3, 4: 4 },
      columns: { 2: 1, 3: 1, 4: 1 },
    },
  });
});

test("leaves examples outside the grid without a tile", () => {
  const tiles = getGalleryTiles([
    getExample("card", { tile: false }),
    getExample("a"),
    getExample("b"),
  ]);
  expect([...tiles.keys()]).toEqual(["a", "b"]);
  expect(tiles.get("a")?.number).toBe(1);
  expect(tiles.get("b")?.columns).toEqual({ 2: 2, 3: 2, 4: 2 });
});

test("writes the place of a tile for the page", () => {
  const tile = getGalleryTiles([getExample("a"), getExample("b")]).get("b");
  expect(getGalleryTileStyle(tile)).toEqual({
    "--tile-span-2": "1",
    "--tile-column-2": "2",
    "--tile-span-3": "2",
    "--tile-column-3": "2",
    "--tile-span-4": "3",
    "--tile-column-4": "2",
  });
  expect(getGalleryTileColumns(tile)).toBe("2-2 3-2 4-2");
  expect(tile && formatGalleryTileNumber(tile)).toBe("02");
  expect(getGalleryTileStyle()).toBeUndefined();
  expect(getGalleryTileColumns()).toBeUndefined();
});

// https://github.com/ariakit/ariakit/pull/8763#discussion_r4866424806
test("makes a tile map only of a gallery whose examples are all tiles", () => {
  const examples = [getExample("card", { tile: false }), getExample("a")];
  const tiles = getGalleryTiles(examples);
  const headings = examples.map((example) => ({
    slug: example.previewId,
    text: example.title,
    depth: 3,
    tile: tiles.get(example.previewId),
  }));
  expect(isGalleryTileMap(headings)).toBe(false);
  expect(isGalleryTileMap(headings.slice(1))).toBe(true);
  expect(isGalleryTileMap([])).toBe(false);
});
