/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */

/**
 * Marks each gallery tile with `data-tile-reached` once the page scrolls to it
 * or past it, so the browser no longer skips the tile. A jump to a section
 * below the gallery passes tiles that never showed, which only have an
 * estimated height. The scroll position would depend on it, and it wouldn't
 * match the page that a reload or Back restores. See gallery.css.
 *
 * Returns a function that stops it, so the observer doesn't run for the tiles
 * of a page that is gone.
 */
export function setupPreviewTiles() {
  const tiles: Element[] = [];
  let frame = 0;
  // A jump can pass all the tiles, which would render in one long frame.
  const markNextTile = () => {
    frame = 0;
    const tile = tiles.shift();
    if (!tile) return;
    tile.setAttribute("data-tile-reached", "");
    frame = requestAnimationFrame(markNextTile);
  };
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        tiles.push(target);
        observer.unobserve(target);
      }
      if (!frame) {
        markNextTile();
      }
    },
    // The top margin is longer than any page, so it has all the tiles above.
    { rootMargin: "1000000px 0px 0px" },
  );
  for (const tile of document.querySelectorAll("[data-tile-card]")) {
    observer.observe(tile);
  }
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
  };
}
