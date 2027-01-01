import { cv } from "clava";
import { hasEdgeColor } from "./edge.ts";
import { frame } from "./frame.ts";
import { hasLayerBackground } from "./layer.ts";
import { text } from "./text.ts";

/**
 * A section quoted from another source, with a bar on the start side in the
 * edge color. The bar leaves out the line spacing above the first line and
 * below the last, so it is about as tall as the text. Paragraphs, lists, and
 * nested quotes inside are spaced like a prose column, and text directly inside
 * flows like a paragraph. It keeps the font, size, and ink of its parent, and
 * also the text color unless it paints a surface.
 */
export const blockquote = cv({
  extend: [frame, text],
  class: "ui-blockquote",
  variants: {
    /**
     * Draws the bar on the start side, so it moves to the right in
     * right-to-left text. `$edge` sets its color, such as `brand`, which then
     * shows in full, while the neutral bar stays light. `false` removes the bar
     * and the space after it, such as for a pull quote or an epigraph.
     * @default true
     */
    $bar: {
      false: "ui-blockquote--bar-false",
    },
    /**
     * Adds quotation marks for the language of the quote, such as „ “ for
     * `lang="de"`, and hangs the opening mark before the start edge of the
     * first child, so the lines of text keep one straight edge. The marks go on
     * the first and last child elements, so put the text in paragraphs. Use it
     * with start-aligned text. Screen readers skip the marks.
     */
    $marks: "ui-blockquote--marks",
  },
  defaultVariants: {
    $bar: true,
    $edgeWeight(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      // Raw edges keep the edge style recipe's cleared defaults.
      if (variants.$edgeRaw) return defaultValue;
      // A bar in a color from $edge shows that color in full. The neutral bar
      // stays light.
      if (hasEdgeColor(variants.$edge)) return 100;
      return "medium";
    },
  },
  refine({ variants, addClass }) {
    if (!hasLayerBackground(variants)) {
      // Inherit the paragraph color unless a surface needs contrasting text.
      addClass("ui-blockquote--clear");
      return;
    }
    // Forced colors remove the fill, which is the only boundary of a quote with
    // a surface and no bar.
    if (variants.$bar !== false) return;
    if (variants.$border != null) return;
    addClass("forced-colors:ak-frame-border");
  },
});

/**
 * Groups a quote with a caption that names its source, so the name stays
 * outside the quoted words. It can be a card that holds both. Without a
 * surface, it keeps the text color of its parent.
 */
export const blockquoteFigure = cv({
  extend: [frame],
  class: "ui-blockquote-figure",
  defaultVariants: {
    // Unrounded, so the gap follows the text size of the figure exactly.
    $gap: "calc(var(--spacing) * 3)",
  },
  refine({ variants, addClass }) {
    if (!hasLayerBackground(variants)) {
      // Inherit text color only on a clear figure to preserve contrast.
      addClass("ui-blockquote-figure--clear");
      return;
    }
    // Forced colors remove the fill, which may be the only boundary.
    if (variants.$border != null) return;
    addClass("forced-colors:ak-frame-border");
  },
});

/**
 * The name of the person or the source of a quote, in smaller muted text. After
 * a quote with a bar, it lines up with the text of the quote. It can't read
 * padding that is set on the quote, so set `$p` on the figure to keep them
 * lined up.
 */
export const blockquoteCaption = cv({
  extend: [text],
  class: "ui-blockquote-caption",
  defaultVariants: {
    $size: 0.875,
    $ink: 70,
  },
});
