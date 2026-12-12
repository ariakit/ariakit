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
 * Gives the stage of each inline example with a size container the width of its
 * card in pixels. A size container that follows the card, such as
 * `w-[32rem] max-w-full @container`, would otherwise get its width from the row
 * subgrid of the page shell. While Chrome sizes the rows of that subgrid, it
 * lays out the content again at other widths, so the query of the container
 * flips on each of these layouts, and the nested grids of the card multiply
 * them. A sidebar toggle could then take seconds. With a width in pixels, the
 * layouts of the shell don't change the width of the example.
 * https://issues.chromium.org/issues/578117951
 *
 * The observer runs before the paint, so the example follows its card in the
 * same frame, but each frame in which the card resizes takes a second layout.
 * Examples without a size container keep following the card in CSS. An element
 * that an example adds later, such as one that shows after a click, isn't
 * checked. The width goes on the stage, whose style is cheap to update, and not
 * on the viewport, whose layer and frame values Chrome would compute again on
 * each frame.
 *
 * A new width can change the height of the card in the same frame. The observer
 * then gets that size on the next frame, and the browser reports a
 * ResizeObserver loop error, which has no visible effect.
 *
 * Cards hydrate as they come near the viewport, so this runs once for the page
 * and covers the examples of cards that have not hydrated yet. Returns a
 * function that stops it, so the observer doesn't run for the cards of a page
 * that is gone.
 */
export function setupPreviewInlineWidths() {
  const stages = new Map<Element, HTMLElement>();
  const observer = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const stage = stages.get(entry.target);
      if (!stage) continue;
      // The card is a grid with one `minmax(0, 1fr)` column, which fills its
      // content box. A hidden card has no width, and its stage fills it again.
      const width = entry.contentBoxSize[0]?.inlineSize;
      stage.style.width = width ? `${width}px` : "";
    }
  });
  for (const viewport of document.querySelectorAll("[data-preview-inline]")) {
    if (!hasSizeContainer(viewport)) continue;
    const stage = viewport.closest("[data-preview-stage]");
    if (!(stage instanceof HTMLElement)) continue;
    const card = stage.parentElement;
    if (!card) continue;
    stages.set(card, stage);
    observer.observe(card);
  }
  return () => observer.disconnect();
}

/**
 * Returns whether an element in the viewport is a size container.
 */
function hasSizeContainer(viewport: Element) {
  for (const element of viewport.querySelectorAll("*")) {
    // Matches both size and inline-size.
    if (getComputedStyle(element).containerType.includes("size")) return true;
  }
  return false;
}
