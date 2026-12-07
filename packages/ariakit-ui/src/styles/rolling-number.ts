import { cv } from "clava";

/** A duration in milliseconds, or a CSS time such as `0.4s`. */
function getTimeValue(value: number | string) {
  if (typeof value === "number") return `${value}ms`;
  return value;
}

/** Escapes text for a CSS string, so `content` can show it. */
function escapeCssString(text: string) {
  return text.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
}

/**
 * A number whose digits roll when the value changes, like the reels of a slot
 * machine. It holds a visual layer of digit strips, which screen readers skip,
 * and a transparent text layer with the formatted value over it, which people
 * can select, copy, and find. Set `dir="auto"` on it, so the parts follow the
 * direction of the text.
 */
export const rollingNumber = cv({
  class: "ui-rolling-number",
  variants: {
    /**
     * Sets how long one roll takes, and how long a part takes to grow or shrink
     * when it enters or leaves. Numbers are milliseconds. Defaults to `600`.
     */
    $duration(value?: number | string) {
      if (value == null) return;
      return { style: { "--rolling-number-duration": getTimeValue(value) } };
    },
    /**
     * Sets the easing curve of the roll. `ease` eases out, and it is the
     * default. `overshoot` goes past the digit and settles back with a small
     * bounce. Other strings are CSS easing functions, such as `linear`.
     */
    $easing(value?: "ease" | "overshoot" | (string & {})) {
      if (value == null) return;
      if (value === "ease") return;
      if (value === "overshoot") return "ui-rolling-number--easing-overshoot";
      return { style: { "--rolling-number-easing": value } };
    },
    /**
     * Sets how much longer each digit rolls than the digit before it, so the
     * digits start together and stop one by one from the left, like the reels
     * of a slot machine. Numbers are milliseconds. Browsers without
     * `sibling-index()` roll all digits together. Defaults to `0`.
     */
    $stagger(value?: number | string) {
      if (value == null) return;
      return { style: { "--rolling-number-stagger": getTimeValue(value) } };
    },
    /**
     * Sets how the digit windows end at the top and the bottom while digits
     * roll. `soft` fades the digits out inside the line box, and `hard` clips
     * them at its edges. A digit at rest looks the same with both.
     */
    $edges: {
      soft: "ui-rolling-number--edges-soft",
      hard: "",
    },
  },
  defaultVariants: {
    $edges: "soft",
  },
});

/**
 * The box of the two layers of a rolling number, the text box and the visual
 * layer, so they line up whatever the display, padding, or alignment of the
 * root.
 */
export const rollingNumberLayers = cv({
  class: "ui-rolling-number-layers",
});

/**
 * The visual layer of a rolling number, with the symbols and the digit windows.
 * Set `aria-hidden` on it, because the text layer holds the value.
 */
export const rollingNumberVisual = cv({
  class: "ui-rolling-number-visual",
});

/**
 * The part of the visual layer from the first digit to the last, with the
 * separators between them. The digits keep their order in right-to-left text,
 * and the stagger counts the parts in the run from the left.
 */
export const rollingNumberRun = cv({
  class: "ui-rolling-number-run",
});

/**
 * A box for one digit window or symbol, which grows when the part enters and
 * shrinks when it leaves.
 */
export const rollingNumberPart = cv({
  class: [
    "ui-rolling-number-part",
    // Stays a class to come after the classes of a caller, so that the reduced
    // motion rule still applies.
    "motion-reduce:transition-none",
  ],
  variants: {
    /**
     * Grows the part from no width when it shows. Set it only on parts that
     * show after the first render, so the server HTML has no motion.
     */
    $entering: "ui-rolling-number-part--entering",
    /** Shrinks the part to no width. Remove the part when the motion ends. */
    $leaving: "ui-rolling-number-part--leaving",
  },
});

/**
 * A digit window, one line tall, that shows one line of its digit strip. The
 * strip rolls when the position changes.
 */
export const rollingNumberDigit = cv({
  class: [
    "ui-rolling-number-digit",
    // Stays a class to come after the classes of a caller, so that the reduced
    // motion rule still applies.
    "motion-reduce:before:transition-none",
  ],
  variants: {
    /**
     * Sets the roll position. The window shows the digit at the position modulo
     * the number of digits, so `12` shows `2`, and `-1` shows `9`. Add the
     * change to the last position, such as `+1` from `9` to `0`, so the strip
     * rolls one step. A string is a CSS expression, such as
     * `var(--price-ones)`, for a value that CSS switches. A roll must stay
     * under three turns of the strip, such as 29 steps from `0` to `9`, or the
     * window shows empty lines while it rolls.
     */
    $position(value?: number | string) {
      if (value == null) return;
      return { style: { "--rolling-number-position": `${value}` } };
    },
    /**
     * Sets the glyphs of the strip, from the glyph of `0` to the largest digit,
     * such as the digits of a numbering system other than `latn`, or `0` to `5`
     * for the tens of seconds in a clock. Defaults to `0` to `9`.
     */
    $digits(value?: readonly string[]) {
      if (!value?.length) return;
      // One line for each glyph. The CSS repeats the strip.
      const glyphs = value.map((glyph) => `${escapeCssString(glyph)}\\A `);
      return {
        style: {
          "--rolling-number-glyphs": `"${glyphs.join("")}"`,
          "--rolling-number-base": `${value.length}`,
        },
      };
    },
  },
});

/** A symbol of a rolling number, such as a sign, a separator, or a unit. */
export const rollingNumberSymbol = cv({
  class: "ui-rolling-number-symbol",
  variants: {
    /** Sets the text of the symbol. */
    $text(value?: string) {
      if (value == null) return;
      const text = `"${escapeCssString(value)}"`;
      return { style: { "--rolling-number-symbol": text } };
    },
  },
});

/**
 * A box before the visual layer that takes no space, so the text layer in it
 * starts where the digits start and lies over them in both directions.
 */
export const rollingNumberTextBox = cv({
  class: "ui-rolling-number-text-box",
});

/**
 * The text layer of a rolling number: the formatted value in transparent text
 * over the digits. People can select, copy, and find it, and screen readers
 * read it as one piece of text.
 */
export const rollingNumberText = cv({
  class: [
    "ui-rolling-number-text",
    // Stays a class to come after the classes of a caller, so that the forced
    // colors rule still applies. A selected number then takes the system pair,
    // which Chromium doesn't give to selected transparent text.
    "forced-colors:selection:bg-[Highlight] forced-colors:selection:text-[HighlightText]",
  ],
});
