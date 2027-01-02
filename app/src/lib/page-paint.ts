/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */

// The styles are in app-shell.css and gallery.css.
const LATER_ATTRIBUTE = "data-app-later";

// The tiles of the gallery, the parts of the text, and the footer.
const PARTS_SELECTOR = [
  ".preview-grid > section",
  ".ui-shell-main-body > :not([data-tile-band]) > *",
  "[data-app-shell] > .ui-shell-footer",
].join(",");

let showAllParts: (() => void) | undefined;

/**
 * Lets the browser show the top of the next page before it lays out the rest.
 * The client router swaps in a whole page at once, and the layout of a long one
 * takes most of the time of a navigation.
 *
 * Call it before the first layout of a page that starts at its top. It returns
 * a function to call once the page can have a layout, which shows the parts on
 * the screen. The others follow after the first paint, more in each frame.
 */
export function paintPageTopFirst() {
  showAllParts?.();
  const parts = new Set(document.querySelectorAll(PARTS_SELECTOR));
  const controller = new AbortController();
  let frame = 0;

  const show = (part: Element) => {
    part.removeAttribute(LATER_ATTRIBUTE);
    parts.delete(part);
  };

  const showAll = () => {
    cancelAnimationFrame(frame);
    controller.abort();
    for (const part of parts) {
      show(part);
    }
  };

  // Each step lays out the page again, so a page with many parts would take
  // long with one part in each frame.
  let count = 1;
  const showNext = () => {
    if (!parts.size) {
      showAll();
      return;
    }
    for (const part of [...parts].slice(0, count)) {
      show(part);
    }
    count *= 2;
    frame = requestAnimationFrame(showNext);
  };

  for (const part of parts) {
    part.toggleAttribute(LATER_ATTRIBUTE, true);
  }
  showAllParts = showAll;
  // A link to a place on the page and the End key need the height of everything
  // above that place.
  for (const type of ["click", "keydown"]) {
    window.addEventListener(type, showAll, {
      capture: true,
      signal: controller.signal,
    });
  }

  return () => {
    // The router scrolls to the top after this.
    const bottom = window.innerHeight - window.scrollY;
    const visibleParts = [...parts].filter((part) => {
      return part.getBoundingClientRect().top < bottom;
    });
    for (const part of visibleParts) {
      show(part);
    }
    // The callback of the first frame still runs before the first paint.
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(showNext);
    });
  };
}
