import { cv, cx } from "clava";
import { getSpacingValue } from "../utils/styles.ts";
import { focus } from "./focus.ts";
import { frameBase } from "./frame.ts";

/**
 * The rules that every area that scrolls shares, such as `scroller`, a carousel
 * row, or a breadcrumb that scrolls. The area contains its overscroll only
 * while it overflows, so the page still scrolls over an area that fits. Script
 * marks the overflow, as `useScroller` does.
 */
export const scrollerBase = cv({
  class: "ui-scroller-base",
});

/**
 * The classes of a visible scrollbar that paints only its thumb. The
 * transparent layer gives the thumb the edge color at the contrast floor, so it
 * stays visible against the surface around the area. A border on the same
 * element gets that color too.
 */
export const scrollerBarClass = cx(
  "ui-scroller-bar",
  "ak-layer ak-layer-transparent ak-edge-contrast",
);

/**
 * An area whose content scrolls, with native scrollbars. Set `$maxHeight` or
 * give it a height, such as with a flex column around it. In a parent frame,
 * `$cover` makes it reach the edges and take the corners of the parent. Only
 * the `Scroller` style component makes it a tab stop for keyboard users in
 * every browser.
 */
export const scroller = cv({
  extend: [scrollerBase, frameBase, focus],
  class: "ui-scroller",
  variants: {
    /**
     * Sets the direction in which the content scrolls: `y`, the default, `x`,
     * or `both`. It clips content past the other axis, and it sets the edges
     * that `$scrollFade` fades.
     */
    $scrollAxis: {
      y: "ui-scroller--axis-y",
      x: "ui-scroller--axis-x",
      both: "ui-scroller--axis-both",
    },
    /**
     * Fades the content at an edge while more content lies past it. The border
     * and the scrollbar keep their color. While the area itself has keyboard
     * focus, nothing fades, because the fade would hide the focus ring. Without
     * scroll-driven animations, nothing fades.
     */
    $scrollFade: "ui-scroller--fade",
    /**
     * Sets the scrollbar: `true`, the default, paints only its thumb, `thin`
     * makes it thinner for dense panels, and `false` hides it. Hide it only
     * with `$scrollFade`, which then shows that more content is hidden.
     */
    $scrollbar: {
      true: scrollerBarClass,
      thin: ["ui-scroller--scrollbar-thin", scrollerBarClass],
      false: "ui-scroller--scrollbar-false",
    },
    /**
     * Sets the maximum height, as a number of spacing steps or a CSS length.
     * Content that fits its scroll area, such as a code block, then fits in
     * this height.
     */
    $maxHeight(value?: string | number) {
      if (value == null) return;
      return {
        class: "ui-scroller--max-height",
        style: { "--scroller-max-height": getSpacingValue(value) },
      };
    },
  },
  defaultVariants: {
    $scrollAxis: "y",
    // Replaces the static false default that the map's false key sets.
    $scrollbar: true,
    $focus: true,
  },
});
