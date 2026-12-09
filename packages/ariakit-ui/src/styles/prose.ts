import { cv } from "clava";
import type { GapValue } from "../utils/styles.ts";
import { getGapLength, getSpacingValue } from "../utils/styles.ts";

/**
 * A column with text-relative vertical spacing. Nested columns reset the gap.
 */
export const proseColumn = cv({
  class: [
    "ui-prose-column",
    "flex-col",
    // Stays a class, so that the display of `listDisclosureContentBody` still
    // comes after it and replaces it.
    "flex",
    // Stays a class to come after the gap of `ui-nav-rows`, which it replaces.
    "gap-(--prose-gap)",
  ],
  variants: {
    /**
     * Sets the vertical gap between children. Numbers scale the spacing token.
     * By default, and with `auto` or `true`, it is 5. `false` and `0` remove
     * it, and `unset` leaves it to the CSS.
     */
    $gap(value?: GapValue) {
      const length = getGapLength(value, getSpacingValue);
      if (length == null) return;
      return { style: { "--prose-gap": length } };
    },
  },
});

/**
 * A prose column with readable text spacing and low-specificity text styles. A
 * child that isn't text, such as a code block, a callout, or a table, takes the
 * leading of a line of its text on each side, so it sits as far from the text
 * as two paragraphs. So does a block in a list row with blocks.
 */
export const prose = cv({
  extend: [proseColumn],
  class: [
    "ui-prose",
    // Stays a class to come after the --_ak-text-alpha of `ink`, which it
    // replaces.
    "ak-dark:ak-ink-75 ak-light:ak-ink-90",
  ],
});
