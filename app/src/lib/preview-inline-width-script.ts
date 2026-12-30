/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */

// The script serializes `observePreviewInlineWidth` when this module loads, so
// it lives apart from `preview-inline-widths.ts`. The page bundle that imports
// that module then doesn't get the serialized function.
import { observePreviewInlineWidth } from "./preview-inline-widths.ts";

declare global {
  interface Window {
    /**
     * The `observePreviewInlineWidth` function that the first inline preview
     * card of the page defines. See `previewInlineWidthScript`.
     */
    appObservePreviewInlineWidth?: (viewport: Element) => void;
  }
}

/**
 * The inline script that hides the stage of an inline example before the
 * example parses. Render it in the stage, before the example. The page can lay
 * out the content that has parsed while it parses the rest, and a size
 * container laid out at the width of the shell can stall that layout. The
 * script after the card shows the stage. See `observePreviewInlineWidth`.
 */
export const previewInlineStageScript = `document.currentScript?.closest("[data-preview-stage]")?.style.setProperty("display", "none");`;

// A card whose script runs before the one that defines the function, which
// Astro doesn't render today, shows its stage, and the page script observes it.
const callScript = `const parent = document.currentScript?.parentElement;
  const viewport = parent?.querySelector("[data-preview-inline]");
  if (!viewport) return;
  const observe = window.appObservePreviewInlineWidth;
  if (observe) {
    observe(viewport);
    return;
  }
  viewport.closest("[data-preview-stage]")?.style.removeProperty("display");`;

/**
 * The inline script that runs `observePreviewInlineWidth` for the example of
 * the card that contains it. Render it after the example, so the example has
 * parsed. The first inline card of the page renders this script, which defines
 * the function, and the cards after it render `previewInlineWidthCallScript`,
 * which calls it. Bundlers that keep function names wrap nested functions in a
 * `__name` helper from the module scope, which the serialized function cannot
 * reach. So the script defines its own.
 */
export const previewInlineWidthScript = `(() => {
  const __name = (target) => target;
  window.appObservePreviewInlineWidth ??= ${observePreviewInlineWidth.toString()};
  ${callScript}
})();`;

/**
 * The inline script of the inline cards after the first one of the page. See
 * `previewInlineWidthScript`.
 */
export const previewInlineWidthCallScript = `(() => {
  ${callScript}
})();`;
