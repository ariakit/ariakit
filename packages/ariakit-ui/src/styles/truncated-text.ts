import { cv } from "clava";

/**
 * Text that its element can cut off, which `TruncatedText` renders. It doesn't
 * cut the text off itself, so the element still needs clipping styles, such as
 * `truncate` or a `$truncate` variant.
 */
export const truncatedText = cv({
  class: "ui-truncated-text",
  variants: {
    /**
     * Fades the text out at the end of the line instead of an ellipsis, only
     * while the element cuts the text off. The fade is about two letters wide,
     * and never wider than the part that the element cuts off. Use it for text
     * on one line, such as with `truncate`. The mask also fades the rest of
     * what the element paints, such as its background and its focus ring, so
     * render it on the text inside a control, such as a label, not on the
     * control. While a `TruncatedText` marquee moves the text, the start fades
     * too.
     */
    $fade: "ui-truncated-text--fade",
  },
});

/**
 * The text that a `TruncatedText` marquee moves, inside the element that cuts
 * it off.
 */
export const truncatedTextMarquee = cv({
  class: "ui-truncated-text-marquee",
});
