import { cv } from "clava";
import { getSpacingValue } from "../utils/styles.ts";
import { frame } from "./frame.ts";
import { progress } from "./progress.ts";

/**
 * Holds a native range input and the track, fill, and thumb drawn under it. The
 * parts share one grid cell. The input stays on top with no paint, so the
 * pointer, the keyboard, and forms use the native control.
 */
export const slider = cv({
  class: "ui-slider",
  variants: {
    /**
     * Sets the position of the value from `0`, at the minimum, to `1`, at the
     * maximum. The fill and the thumb follow it.
     */
    $value: (value?: number | string) => {
      if (value == null) return;
      return { style: { "--slider-value": `${value}` } };
    },
    /**
     * Sets the size of the thumb. The drawn thumb and the thumb of the native
     * input take it, so the pointer sets the value that the drawn thumb shows.
     * Numbers scale the spacing token.
     */
    $thumbSize: (value?: string | number) => {
      if (value == null) return;
      return { style: { "--slider-thumb-size": getSpacingValue(value) } };
    },
  },
  defaultVariants: {
    $thumbSize: 5,
  },
});

/**
 * The native range input of a slider. It has no paint, and its thumb has the
 * size of the drawn thumb, so the value under the pointer is the value that the
 * drawn thumb shows. Forced colors show the native control instead.
 */
export const sliderInput = cv({
  class: [
    "ui-slider-input",
    // Use classes so forced colors can override caller styles and expose the
    // native slider.
    "forced-colors:opacity-100 forced-colors:appearance-auto",
    "forced-colors:[&::-webkit-slider-thumb]:appearance-auto",
  ],
});

/**
 * The track of a slider, which holds its fill and its thumb. The thumb takes
 * its color against the track, like the fill, so the two match.
 */
export const sliderTrack = cv({
  extend: [progress],
  class: [
    "ui-slider-track",
    // This class overrides `ui-progress` overflow to fit the wider thumb.
    "overflow-visible",
    // This class overrides `ui-progress` display to hide the custom track in
    // forced colors.
    "forced-colors:hidden",
  ],
});

/** The filled part of a slider track, from its start to the thumb center. */
export const sliderFill = cv({
  extend: [frame],
  class: "ui-slider-fill ui-slider-disabled-part",
  defaultVariants: {
    $layer: "brand",
    $contrast: 50,
  },
});

/** The thumb of a slider, at the value of its input. */
export const sliderThumb = cv({
  extend: [frame],
  class: [
    "ui-slider-thumb",
    // Keep both insets as classes so Tailwind preserves their order.
    "top-1/2",
    // Percentages use the track width, which matches the input. Logical start
    // puts the minimum on the right in RTL.
    "inset-s-[calc(var(--slider-value,0)*(100%-var(--slider-thumb-size)))]",
    "ak-outline ak-outline-brand ui-slider-disabled-part",
  ],
  defaultVariants: {
    // The thumb takes the color of the fill, so the two read as one shape.
    $layer: "brand",
    $contrast: 50,
    $rounded: "full",
    $forceRounded: true,
    $p: "none",
  },
});
