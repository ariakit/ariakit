/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */

// How far the squares of a bounding box reach past its tile, in pixels. See
// bounding-box.css.
const SQUARE_REACH = 4;

/**
 * Shows the top of the bounding box of the active tile over the top ruler, from
 * where its squares reach the ruler to where the edges of the tile and the
 * ruler touch, which is where a link to the tile puts it. Farther up, the ruler
 * covers the bounding box with the tile. See rulers.css. Call it once, since it
 * follows every page that the client router shows.
 */
export function setupRulerSelection() {
  let tile: Element | null = null;

  const update = () => {
    const selection = document.querySelector<HTMLElement>(
      "[data-app-ruler-selection]",
    );
    const header = selection?.parentElement;
    const ruler = document.querySelector('[data-app-ruler="top"]');
    if (!selection || !header || !ruler) return;
    const tileRect = tile?.getBoundingClientRect();
    const rulerRect = ruler.getBoundingClientRect();
    // Less than a pixel past the edge is a fraction of a scroll position.
    const gap = tileRect ? tileRect.top - rulerRect.bottom : Number.NaN;
    const meets = gap > -1 && gap < SQUARE_REACH;
    selection.hidden = !meets;
    if (!tileRect || !meets) return;
    const headerRect = header.getBoundingClientRect();
    selection.style.top = `${tileRect.top - headerRect.top}px`;
    selection.style.left = `${tileRect.left - headerRect.left}px`;
    selection.style.width = `${tileRect.width}px`;
  };

  // A fold of a sidebar resizes the tile without a scroll.
  const observer = new ResizeObserver(update);

  const updateTile = () => {
    // A card outside a grid has no bounding box to continue over the ruler.
    tile = document.querySelector(
      "[data-preview-active]:has(> [data-tile-bounding-box])",
    );
    observer.disconnect();
    if (tile) {
      observer.observe(tile);
    }
    update();
  };

  // A tile becomes active as it takes the focus or a click, before or after the
  // page scrolls to it.
  new MutationObserver(updateTile).observe(document.documentElement, {
    subtree: true,
    attributeFilter: ["data-preview-active"],
  });
  document.addEventListener("astro:after-swap", updateTile);
  document.addEventListener(
    "scroll",
    () => {
      if (!tile) return;
      update();
    },
    { passive: true },
  );
}
