import { cv } from "clava";
import { getScaledStyleClass } from "../utils/styles.ts";
import {
  nav,
  navGroupLabel,
  navItem,
  navLink,
  navLinkGuide,
  navLinkGuideBar,
  navLinkMarker,
  navList,
} from "./nav.ts";
import { text } from "./text.ts";

/**
 * A table of contents: a navigation region whose rows sit along a guide that
 * bends into nested lists. The bar on the guide covers the rows whose sections
 * are on screen: the style component measures the rows and sets the range of
 * the bar, which glides when the range changes. `$size` sets the font size of
 * the label and the rows, which also scales their padding and the guide. It
 * defaults to `sm`. `$itemPadding` sets the padding of the label and the rows,
 * and defaults to `1.5`.
 *
 * The guide, the bar, and the markers are those of a navigation: `$guide` sets
 * the look of the guide and defaults to `smooth`. `tree` gives each row the
 * full width with one line for each level above it, and the bar runs straight,
 * halfway between the rows and the edge. `false` shows the indent only, with no
 * guide and no bar. `$barWidth` sets the thickness of the bar and defaults to
 * 1px. `$marker` sets the marker of the top-level rows, `$markerHighlight` sets
 * how a marker shows that the bar covers it, and `$indent`, `$markerSize`, and
 * `$bulletSize` size them. The dots are smaller than the bullets of a list by
 * default.
 */
export const toc = cv({
  extend: [nav, text],
  class: "ui-toc",
  defaultVariants: {
    $size: "sm",
    // A function overrides the navigation's computed guide default.
    $guide: () => "smooth" as const,
    // Smaller than the bullet of a list, for the smaller rows. A whole number
    // of pixels stays centered on the guide.
    $bulletSize: "round(0.375em, 1px)",
    // As thin as the guide, which the bar covers along many rows.
    $barWidth: 1,
    $gap: 0.5,
    $itemPadding: 1.5,
  },
});

/** The title above the rows, which names the table of contents. */
export const tocLabel = cv({
  extend: [navGroupLabel],
  class: "ui-toc-label",
});

/**
 * A list of rows. The outermost list has its own box, which leaves room for the
 * guide and can scroll its rows, and each nested list indents its rows.
 */
export const tocList = cv({
  extend: [navList],
  class: "ui-toc-list",
  defaultVariants: {
    $gutter: true,
  },
});

/** A list item that holds a link and the nested list of its rows. */
export const tocItem = cv({
  extend: [navItem],
  class: "ui-toc-item",
});

/**
 * A table of contents link. The current link gets a lighter surface and full
 * ink, and keeps the normal weight, so long labels don't wrap differently while
 * the page scrolls. Bold marks it, and full ink and bold mark its parents, on
 * request.
 */
export const tocLink = cv({
  extend: [navLink],
  class: [
    "ui-toc-link",
    // Forced colors remove the selected surface.
    "ui-selected:forced-colors:ak-frame-border-[length:max(1px,var(--border-width,1px))]",
  ],
  variants: {
    // The bar follows the guide, so the link needs no room for an inset bar.
    $barWidth: null,
    /**
     * Shows the current link in a heavier weight. A heavier label can wrap
     * differently and move the rows after it.
     */
    $selectedBold: {
      true: "ui-toc-link--selected-bold-true",
      false: "ui-selected:font-normal",
    },
    /**
     * Sets text strength from `0` to `100` for the links whose nested rows hold
     * the current link. The value inherits into slots.
     */
    $parentInk(value?: (string & {}) | number | false) {
      // Read the parent's current-descendant flag with a style query. The item
      // and repeated class match or beat `navLink` ink and weight specificity.
      return getScaledStyleClass({
        value,
        allowZero: true,
        property: "--parent-ink",
        class:
          "[li.ui-toc-item>&&&]:[@container_style(--toc-item-nested-current:1)]:ak-ink-(--parent-ink)",
      });
    },
    /**
     * Shows the links whose nested rows hold the current link in a heavier
     * weight.
     */
    // The $parentInk selector lets this class override the weight from
    // `navLink`.
    $parentBold:
      "[li.ui-toc-item>&&&]:[@container_style(--toc-item-nested-current:1)]:font-adaptive",
  },
  defaultVariants: {
    // Press scaling would pull the guide, bar and marker out of line with
    // neighboring rows.
    $active: false,
  },
});

/**
 * A hidden piece of a link that draws its part of the guide. The edge variants
 * give it a color of its own, `$line` sets the line style, and `$radius` sets
 * the radius of the curves, which the bar piece of the link must also get.
 */
export const tocLinkGuide = cv({
  extend: [navLinkGuide],
  class: "ui-toc-link-guide",
});

/**
 * A hidden piece of a link that draws its part of the bar over the guide: the
 * bar of a navigation link on a guide. The style component measures the inset
 * of the piece from the edges of its row to place the bar.
 */
export const tocLinkBar = cv({
  extend: [navLinkGuideBar],
  class: "ui-toc-link-bar",
  defaultVariants: {
    // The style component sets one range on all pieces.
    $glide: true,
  },
});

/** A hidden marker on the guide at a row: the marker of a navigation link. */
export const tocLinkMarker = cv({
  extend: [navLinkMarker],
  class: "ui-toc-link-marker",
  defaultVariants: {
    $glide: true,
  },
});
