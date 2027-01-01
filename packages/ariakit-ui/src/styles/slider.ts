import { cv, cx } from "clava";
import { includes } from "../utils/includes.ts";
import { COLOR_VALUES, getSpacingValue } from "../utils/styles.ts";
import type { ColorValues } from "../utils/styles.ts";
import { controlFieldDescription, controlFieldLabel } from "./control.ts";
import { frame } from "./frame.ts";
import { input } from "./input.ts";
import { text } from "./text.ts";

/** Resolves a named color or a CSS color for the fill of a slider. */
function getSliderFill(value?: ColorValues | (string & {})) {
  if (value == null) return;
  const color = includes(COLOR_VALUES, value) ? `var(--color-${value})` : value;
  return { style: { "--slider-fill": color } };
}

/** The color of the fill, for the parts that match it. */
const FILL_LAYER = "var(--slider-fill, var(--color-brand))";

/**
 * Holds the native range input of a slider, or the two inputs of a range, and
 * the track, marks, and thumbs drawn under them. The parts share one grid cell.
 * The inputs stay on top with no paint, so the pointer, the keyboard, and forms
 * use the native control.
 */
export const slider = cv({
  class: "ui-slider",
  variants: {
    /**
     * Sets the position of the value from `0`, at the minimum, to `1`, at the
     * maximum. The fill and the thumb follow it. In a range, this is the
     * position of the end thumb.
     */
    $value(value?: number | string) {
      if (value == null) return;
      return { style: { "--slider-value": `${value}` } };
    },
    /** Sets the position of the start thumb of a range, from `0` to `1`. */
    $start(value?: number | string) {
      if (value == null) return;
      return {
        class: "ui-slider--range",
        style: { "--slider-start": `${value}` },
      };
    },
    /**
     * Sets the color of the fill and of the parts that match it: the hole of a
     * thumb, the dots on the fill, and the focus ring. Takes a named color, or
     * any color value. The default is `brand`. For text inside the track, set
     * it on the `sliderField`, so the text gets a color that is readable on it.
     */
    $fill: getSliderFill,
    /**
     * Sets the shape of the thumb. `pin` is a tall and slim thumb, which hides
     * less of the track and of its marks.
     */
    $thumbKind: {
      round: "",
      pin: "ui-slider--thumb-kind-pin",
    },
    /**
     * Sets the size of the thumb: its diameter, or the height of a pin, which
     * is a third as wide. The drawn thumb and the thumb of the native input
     * take it, so the pointer sets the value that the drawn thumb shows. A
     * thumb that is smaller than the track stays inside it. Numbers scale the
     * spacing token. The default is `5`, and `6` for a pin.
     */
    $thumbSize(value?: string | number) {
      if (value == null) return;
      return { style: { "--slider-thumb-size": getSpacingValue(value) } };
    },
    /**
     * Sets the thickness of the track, which also sets how far a thumb inside
     * it can move. Numbers scale the spacing token. The default is `2`, `4` for
     * a wedge, and `10` for a track with text inside. In the framework
     * components, set it on the track.
     */
    $thickness(value?: string | number) {
      if (value == null) return;
      return { style: { "--slider-thickness": getSpacingValue(value) } };
    },
    /**
     * Tells the thumb about the `$shape` of the track, so its hole fits the
     * track. In the framework components, set it on the track.
     */
    $shape: {
      pill: "",
      wedge: "ui-slider--shape-wedge",
    },
    /** Draws the slider for a `sliderField` with its text inside the track. */
    $inside: "ui-slider--inside",
  },
  defaultVariants: {
    $thumbKind: "round",
    $shape: "pill",
    $thumbSize(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      if (variants.$inside) return 4.5;
      return variants.$thumbKind === "pin" ? 6 : 5;
    },
    $thickness(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      if (variants.$inside) return 10;
      return variants.$shape === "wedge" ? 4 : 2;
    },
  },
});

/**
 * The native range input of a slider. It has no paint, and its thumb has the
 * size of the drawn thumb, so the value under the pointer is the value that the
 * drawn thumb shows. In forced colors, a slider with one thumb shows the native
 * control instead, and a range keeps its drawn parts.
 */
export const sliderInput = cv({
  class: [
    "ui-slider-input",
    // Use classes so forced colors can override caller styles and expose the
    // native slider. The CSS of a range overrides these classes.
    "forced-colors:opacity-100 forced-colors:appearance-auto",
    "forced-colors:[&::-webkit-slider-thumb]:appearance-auto",
  ],
  variants: {
    /**
     * Sets the thumb of a range that the input moves. Each input takes the
     * pointer on its side of the middle between the two thumbs.
     */
    $thumb: {
      start: "ui-slider-input--thumb-start",
      end: "ui-slider-input--thumb-end",
    },
  },
});

/** The track of a slider, which holds its fill. */
export const sliderTrack = cv({
  extend: [frame],
  class: [
    "ui-slider-track",
    // This class overrides caller styles to hide the drawn track in forced
    // colors.
    "forced-colors:hidden",
  ],
  variants: {
    /**
     * Sets the shape of the track. A `wedge` gets higher toward the maximum, as
     * for a volume. Browsers without the `shape()` function draw a pill.
     */
    $shape: {
      pill: "",
      wedge: "ui-slider-track--shape-wedge",
    },
    /**
     * Sets the thickness of the track. Numbers scale the spacing token. The
     * slider sets the default.
     */
    $thickness(value?: string | number) {
      if (value == null) return;
      return { style: { "--slider-thickness": getSpacingValue(value) } };
    },
    /** Draws the track for text inside it, with the focus ring around it. */
    $inside: "ak-outline",
  },
  defaultVariants: {
    $shape: "pill",
    // An inset ring preserves the track dimensions.
    $border: true,
    $borderType: "inset",
    $forceRounded: true,
    $p: "none",
    $lightnessOffset(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      // No thumb shows the value of a slider with text inside, so its fill
      // needs 3:1 against the track, also in dark mode.
      return variants.$inside ? 0.5 : 2;
    },
    $edgeWeight(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      return variants.$inside ? "normal" : "adaptive";
    },
    $rounded(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      return variants.$inside ? "lg" : "full";
    },
  },
});

/**
 * The filled part of a slider track, from its start, or from the start thumb of
 * a range, to the thumb. `$contrast` compares it with the surface behind the
 * slider, and not with the track. Use it with a `$filled` thumb, because a hole
 * and the text inside the track keep the plain color of the slider's `$fill`.
 */
export const sliderFill = cv({
  extend: [frame],
  class: "ui-slider-fill",
  defaultVariants: {
    $layer: FILL_LAYER,
  },
  refine({ variants, addClass }) {
    if (!variants.$contrast) return;
    // The thumb also compares its contrast with the surface behind the slider,
    // so a `$filled` thumb with the same `$contrast` has the same color.
    addClass("ui-slider-fill--contrast ak-outset");
  },
});

/**
 * The thumb of a slider, at the value of its input. It is white on light and
 * dark surfaces, and it shows the value, so the fill can have less contrast.
 */
export const sliderThumb = cv({
  extend: [frame],
  class: [
    "ui-slider-thumb ak-outline",
    // These classes override caller styles in forced colors and under reduced
    // motion.
    "forced-colors:hidden motion-reduce:transition-none",
  ],
  variants: {
    /** Sets the thumb of a range that this is. */
    $thumb: {
      start: "ui-slider-thumb--thumb-start",
      end: "",
    },
    /**
     * Draws a hole in the middle of the thumb, in the color of the fill and as
     * high as the track, so the fill seems to go through the thumb.
     */
    $hole: "ui-slider-thumb--hole after:ak-layer",
    /**
     * Splits the thumb from the track with a gap, which is a ring in the color
     * of the surface behind the slider.
     */
    $split: "ui-slider-thumb--split",
    /**
     * Paints the thumb in the color of the fill. Use it with `$split`, so the
     * thumb stands apart from the fill. No white part shows the value then, so
     * set `$contrast` on both the thumb and the fill.
     */
    $filled: "ui-slider-thumb--filled",
    /** Draws the thumb as a handle at the end of a fill with text on it. */
    $inside: "ui-slider-thumb--inside",
  },
  defaultVariants: {
    $layer(defaultValue, variants) {
      // Replace only frame's transparent default; preserve explicit colors.
      if (defaultValue !== "transparent") return defaultValue;
      return variants.$filled ? FILL_LAYER : "white";
    },
    $rounded: "full",
    $forceRounded: true,
    $p: "none",
    // On a dark surface, a light ring around the white thumb would blur its
    // edge.
    $borderType: "appearance",
    $border(defaultValue, variants) {
      return defaultValue ?? !variants.$filled;
    },
    $edgeContrast: true,
  },
  refine({ variants, addClass }) {
    if (!variants.$contrast) return;
    addClass("ui-slider-thumb--contrast");
  },
});

/**
 * The marks of a slider scale. Assistive technology reads the value of the
 * input, so hide the marks from it.
 */
export const sliderMarks = cv({
  class: "ui-slider-marks",
  variants: {
    /**
     * Sets the look of the marks. `ruler` draws lines under the track, with
     * long lines and their values at each `majorStep`. `dots` draws dots in the
     * track, which needs a track that is thicker than the dots.
     */
    $kind: {
      ruler: "ui-slider-marks--kind-ruler",
      dots: "ui-slider-marks--kind-dots",
    },
    /** Keeps space for long lines in a ruler, and for the text under them. */
    $labels: "ui-slider-marks--labels",
  },
  defaultVariants: {
    $kind: "ruler",
  },
});

/** One mark in `sliderMarks`. */
export const sliderMark = cv({
  class: "ui-slider-mark data-filled:ak-layer",
  variants: {
    /** Sets the position of the mark from `0` to `1`. */
    $value(value?: number | string) {
      if (value == null) return;
      return { style: { "--slider-mark": `${value}` } };
    },
    /** Sets the length of a line in a ruler. */
    $size: {
      small: "",
      medium: "ui-slider-mark--size-medium",
      large: "ui-slider-mark--size-large",
    },
  },
  defaultVariants: {
    $size: "small",
  },
});

/** The text under a mark of a ruler. */
export const sliderMarkLabel = cv({
  extend: [text],
  class: "ui-slider-mark-label tabular-nums",
  defaultVariants: {
    $ink: 70,
  },
});

/**
 * Lays out a slider with its label and its value, above the track or inside it.
 */
export const sliderField = cv({
  class: "group/field ui-slider-field",
  variants: {
    /**
     * Puts the label and the value inside the track. The text changes its color
     * where the fill ends. The thumb shows only while the pointer or the
     * keyboard uses the slider. Forced colors keep the text above the slider.
     */
    $inside: "ui-slider-field--inside",
    /**
     * Sets the color of the fill and of the parts that match it, for the slider
     * in the field. Takes a named color, or any color value.
     */
    $fill: getSliderFill,
    /** Sets the position of the value, or of the end of a range. */
    $value(value?: number | string) {
      if (value == null) return;
      return { style: { "--slider-value": `${value}` } };
    },
    /** Sets the position of the start of a range. */
    $start(value?: number | string) {
      if (value == null) return;
      return { style: { "--slider-start": `${value}` } };
    },
  },
});

/** The colors of text inside a track, which follow the end of the fill. */
const insideTextClasses = cx(
  "ui-slider-inside-text ak-layer",
  "ak-layer-color-(--slider-fill,var(--color-brand))",
);

/** The label of a slider, at the start of a `sliderField`. */
export const sliderLabel = cv({
  extend: [controlFieldLabel],
  class: "col-1",
  variants: {
    /** Colors the text for a track that it is inside. */
    $inside: insideTextClasses,
  },
  defaultVariants: {
    $truncate: true,
  },
});

/** The value of a slider, at the end of a `sliderField`. */
export const sliderValue = cv({
  extend: [text],
  class: [
    "ui-slider-value tabular-nums ui-base:text-[0.875em]",
    "group-ui-field-disabled/field:ak-ink-0",
    "group-ui-field-disabled/field:forced-colors:text-[GrayText]",
  ],
  variants: {
    /** Colors the text for a track that it is inside. */
    $inside: [insideTextClasses, "ui-slider-value--inside font-medium"],
  },
  defaultVariants: {
    $ink(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      return variants.$inside ? undefined : 70;
    },
  },
});

/**
 * An input for the value of a slider, in place of its text. It grows with the
 * number.
 */
export const sliderValueInput = cv({
  extend: [input],
  class: "ui-slider-value-input tabular-nums",
  defaultVariants: {
    $fitContent: true,
    $p: 1,
  },
});

/** Hint text under a slider in a `sliderField`. */
export const sliderDescription = cv({
  extend: [controlFieldDescription],
  class: "col-span-full",
});
