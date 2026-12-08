import { cv } from "clava";
import { includes } from "../utils/includes.ts";
import {
  COLOR_VALUES,
  getScaledStyleValue,
  getSpacingValue,
} from "../utils/styles.ts";
import type { ColorValues } from "../utils/styles.ts";
import { getStructuralLayer, layer } from "./layer.ts";

type PatternKind =
  | "dots"
  | "grid"
  | "lines"
  | "stripes"
  | "checkerboard"
  | "crosses"
  | "graph"
  | "noise";

type PatternFade =
  | "edges"
  | "x"
  | "y"
  | "top"
  | "bottom"
  | "start"
  | "end"
  | "radial"
  | "hole";

// Quiet default opacities on the 0–100 scale. Small marks, such as dots and
// crosses, cover less of the surface, so they need more opacity to show.
const KIND_OPACITY = {
  dots: 24,
  grid: 14,
  lines: 10,
  stripes: 10,
  checkerboard: 6,
  crosses: 30,
  graph: 12,
  noise: 40,
} satisfies Record<PatternKind, number>;

// A fade at both ends of an axis ramps over less of each end than a fade at one
// end. Radial and hole fades fit the ellipse to the farthest side: a closest
// side at the center of the fade, such as with `$fadeAt="top"`, would collapse
// the ellipse, so a radial fade would hide the whole pattern and a hole fade
// would clear nothing.
const FADE_SIZE = {
  edges: "20%",
  x: "20%",
  y: "20%",
  top: "40%",
  bottom: "40%",
  start: "40%",
  end: "40%",
  radial: "farthest-side",
  hole: "farthest-side",
} satisfies Record<PatternFade, string>;

/**
 * Paints a repeating pattern behind the children of an element, such as dots,
 * grid lines, or a checkerboard. The pattern is decoration: forced colors hide
 * it, so say any meaning in text. It takes the text color of the layer of the
 * element at a low opacity, so it follows light, dark, and colored layers,
 * including one that layer variants paint on the element. Without them, it adds
 * no layer of its own, so an element that it renders keeps its layer, such as a
 * `Frame` with `$layer`. A higher contrast setting makes the text stronger but
 * leaves the pattern as it is, so the pattern doesn't compete with the text.
 *
 * The pattern paints on the `::before` pseudo-element of the element, over its
 * box. Wrap a replaced element, such as `<input>` or `<img>`, instead of
 * rendering it with the pattern. A control after the first in a control group,
 * and a row after the first in a navigation, use their `::before` to take the
 * pointer in the gap before them. With a pattern, that gap belongs to the group
 * or the navigation. In a scroll container, the pattern stays in the visible
 * box and scrolls away with the content, so put the pattern inside the scroll
 * container, on an element that wraps the content.
 */
export const pattern = cv({
  extend: [layer],
  class: [
    "ui-pattern",
    // Stays a class to come after the classes of a caller, so that the forced
    // colors rule still applies.
    "forced-colors:before:hidden",
  ],
  variants: {
    /**
     * Sets the shape that repeats. `$size` and `$thickness` set its spacing and
     * line width:
     * - `dots`: dots at the center of each tile. `$thickness` is the diameter.
     * - `grid`: lines in both directions.
     * - `lines`: horizontal lines.
     * - `stripes`: diagonal lines. `$size` is the horizontal distance between
     *   them.
     * - `checkerboard`: squares of `$size`.
     * - `crosses`: small crosses at the center of each tile, with arms of a
     *   fifth of `$size`, and at least 3px.
     * - `graph`: a grid with a stronger line every five tiles.
     * - `noise`: fine grain. `$size` is the grain tile, which defaults to
     *   160px.
     */
    $kind: {
      dots: "ui-pattern--kind-dots",
      grid: "ui-pattern--kind-grid",
      lines: "ui-pattern--kind-lines",
      stripes: "ui-pattern--kind-stripes",
      checkerboard: "ui-pattern--kind-checkerboard",
      crosses: "ui-pattern--kind-crosses",
      graph: "ui-pattern--kind-graph",
      noise: "ui-pattern--kind-noise",
    },
    /**
     * Paints an image as the tile in place of `$kind`, such as an SVG data URL.
     * The image is a mask: its opaque parts take the pattern color. `$size`
     * sets the tile width, and the height follows the aspect ratio of the
     * image, so use an image that has one, such as an SVG with `width` and
     * `height`. A gradient has none, so its tile would fill the height of the
     * element instead of repeating. Use a data URL, a root-relative path, or an
     * absolute URL: a path-relative URL resolves against the style sheet, not
     * the page.
     */
    $image(value?: string) {
      if (!value) return;
      return {
        class: "ui-pattern--image",
        style: { "--pattern-image": value },
      };
    },
    /**
     * Sets the size of the tile that repeats. Numbers scale the spacing token
     * and round to a multiple of 4px, so lines stay sharp at common zoom
     * levels. Strings pass through, such as `"6px"`. Defaults to `4`, or to
     * `"160px"` for `noise`.
     */
    $size(value?: string | number) {
      if (value == null) return;
      const size =
        typeof value === "string"
          ? value
          : `round(${getSpacingValue(value)}, 4px)`;
      return { style: { "--pattern-size": size } };
    },
    /**
     * Sets the line width, or the dot diameter of `dots`. Numbers are pixels.
     * Defaults to `1`, or to `2` for `dots`.
     */
    $thickness(value?: string | number) {
      if (value == null) return;
      const thickness = typeof value === "number" ? `${value}px` : value;
      return { style: { "--pattern-thickness": thickness } };
    },
    /**
     * Fades the pattern out:
     * - `edges`, `x`, and `y`: toward the edges on both axes, or on one.
     * - `top`, `bottom`, `start`, and `end`: toward one edge.
     * - `radial`: away from a point, in an ellipse.
     * - `hole`: toward a point, so that text there stays clear.
     */
    $fade: {
      edges: "ui-pattern--fade-edges",
      x: "ui-pattern--fade-x",
      y: "ui-pattern--fade-y",
      top: "ui-pattern--fade-top",
      bottom: "ui-pattern--fade-bottom",
      start: "ui-pattern--fade-start",
      end: "ui-pattern--fade-end",
      radial: "ui-pattern--fade-radial",
      hole: "ui-pattern--fade-hole",
    },
    /**
     * Sets how far an edge fade reaches from each faded edge, or the size of a
     * radial or hole fade, which takes the sizes of `radial-gradient()`, such
     * as `"60% 40%"`. Numbers scale the spacing token, and a single length
     * makes a circle. A circle can't take a percentage, such as `"50%"`.
     * Defaults to `"40%"` for a fade at one edge, `"20%"` for fades at two
     * ends, and `"farthest-side"` for radial and hole fades. Chrome and Firefox
     * reject a radial size that mixes a length and a percentage in one
     * function, such as `"min(24rem, 90%) 60%"`. An invalid radial size fills
     * the whole element with the pattern color.
     */
    $fadeSize(value?: string | number) {
      if (value == null) return;
      return { style: { "--pattern-fade-size": getSpacingValue(value) } };
    },
    /**
     * Sets the center of a radial or hole fade, as a CSS position, such as
     * `"50% 30%"`. Pass a `var()` to move it from CSS. Defaults to `"center"`.
     */
    $fadeAt(value?: string) {
      if (!value) return;
      return { style: { "--pattern-fade-at": value } };
    },
    /**
     * Starts the tiles at the center of the element instead of the start
     * corner, so the partial tiles at both sides have the same size.
     */
    $center: "ui-pattern--center",
    /**
     * Sets the color of the pattern, as a named color, such as `brand`, or any
     * CSS color. `$opacity` still applies. Defaults to the text color of the
     * layer.
     */
    $color(value?: ColorValues | (string & {})) {
      if (!value) return;
      const color = includes(COLOR_VALUES, value)
        ? `var(--color-${value})`
        : value;
      return { style: { "--pattern-color": color } };
    },
    /**
     * Sets the opacity of the pattern, from `0` to `100`. Defaults to a quiet
     * value for each kind, such as `24` for `dots` and `14` for `grid`. With
     * `$image`, the default still follows `$kind`, which is `dots` unless set.
     */
    $opacity(value?: string | number) {
      if (value == null) return;
      if (value === "") return;
      return { style: { "--pattern-opacity": getScaledStyleValue(value) } };
    },
  },
  defaultVariants: {
    $layer(defaultValue, variants) {
      // Replace only the true default of layer. An extender default of true is
      // the same value, so it takes this default too.
      if (defaultValue !== true) return defaultValue;
      // Take the color of the surface around it without a layer of its own, so
      // an element that it renders keeps its layer, unless a layer variant
      // paints the pattern. The $fade of a pattern fades the pattern, not the
      // layer.
      return getStructuralLayer({ ...variants, $fade: undefined });
    },
    $kind: "dots",
    $size(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      // A custom image replaces the tile of the kind.
      if (variants.$image) return 4;
      if (variants.$kind === "noise") return "160px";
      return 4;
    },
    $thickness(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      // A custom image, the checkerboard, and the noise draw no lines.
      if (variants.$image) return defaultValue;
      if (variants.$kind === "checkerboard") return defaultValue;
      if (variants.$kind === "noise") return defaultValue;
      if (variants.$kind === "dots") return 2;
      return 1;
    },
    $fadeSize(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      if (variants.$fade == null) return defaultValue;
      return FADE_SIZE[variants.$fade];
    },
    $fadeAt(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      if (variants.$fade === "radial") return "center";
      if (variants.$fade === "hole") return "center";
      return defaultValue;
    },
    $opacity(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      return KIND_OPACITY[variants.$kind ?? "dots"];
    },
  },
});

/**
 * Clears the pattern behind its children with a soft patch of the surface
 * color. Use it inside a pattern, on text over a flat surface. Over a gradient
 * or a photo, the patch shows, so use a hole fade instead.
 */
export const patternHalo = cv({
  class: [
    "ui-pattern-halo",
    // Stays a class to come after the classes of a caller, so that the forced
    // colors rule still applies.
    "forced-colors:before:hidden",
  ],
});
