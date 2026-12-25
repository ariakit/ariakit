import { cv } from "clava";
import { includes } from "../utils/includes.ts";
import {
  COLOR_VALUES,
  getPaddingValue,
  getScaledStyleValue,
  getSpacingValue,
} from "../utils/styles.ts";
import type { ColorValues } from "../utils/styles.ts";
import { boundingBox } from "./bounding-box.ts";
import { getStructuralLayer, layer } from "./layer.ts";

// Classes and not styles, because Tailwind CSS writes no variable for a color
// of an inline theme or of a JavaScript config.
const patternColorClasses = {
  canvas: "[--pattern-color:--theme(--color-canvas)]",
  brand: "[--pattern-color:--theme(--color-brand)]",
  secondary: "[--pattern-color:--theme(--color-secondary)]",
  success: "[--pattern-color:--theme(--color-success)]",
  warning: "[--pattern-color:--theme(--color-warning)]",
  danger: "[--pattern-color:--theme(--color-danger)]",
} satisfies Record<ColorValues, string>;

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
  | "top-start"
  | "top-end"
  | "bottom-start"
  | "bottom-end"
  | "radial"
  | "hole";

// Small marks cover less area, so they need more opacity on the 0–100 scale.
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

// Shorten ramps when both ends fade. At an edge like $fadeAt="top", the closest
// side would collapse the ellipse, hiding the whole pattern or leaving no hole.
// Use the farthest side instead.
const FADE_SIZE = {
  edges: "20%",
  x: "20%",
  y: "20%",
  top: "40%",
  bottom: "40%",
  start: "40%",
  end: "40%",
  "top-start": "40%",
  "top-end": "40%",
  "bottom-start": "40%",
  "bottom-end": "40%",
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
 * rendering it with the pattern. A control in a control group and a row in a
 * navigation use their `::before` to take the pointer in the gap before them
 * and outside their round corners. With a pattern, that space belongs to the
 * group or the navigation. In a scroll container, the pattern stays in the
 * visible box and scrolls away with the content, so put the pattern inside the
 * scroll container, on an element that wraps the content.
 */
export const pattern = cv({
  extend: [layer],
  class: [
    "ui-pattern",
    // Use a class so forced colors hide the pattern even with caller styles.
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
     * - `top-start`, `top-end`, `bottom-start`, and `bottom-end`: toward the
     *   two edges at a corner.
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
      "top-start": "ui-pattern--fade-top-start",
      "top-end": "ui-pattern--fade-top-end",
      "bottom-start": "ui-pattern--fade-bottom-start",
      "bottom-end": "ui-pattern--fade-bottom-end",
      radial: "ui-pattern--fade-radial",
      hole: "ui-pattern--fade-hole",
    },
    /**
     * Sets how far an edge fade reaches from each faded edge, or the size of a
     * radial or hole fade, which takes the sizes of `radial-gradient()`, such
     * as `"60% 40%"`. Numbers scale the spacing token, and a single length
     * makes a circle. A circle can't take a percentage, such as `"50%"`.
     * Defaults to `"40%"` for a fade at one edge or a corner, `"20%"` for fades
     * at two ends, and `"farthest-side"` for radial and hole fades. Chrome and
     * Firefox reject a radial size that mixes a length and a percentage in one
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
     * corner, so the partial tiles at both sides have the same size. With
     * `$cells`, it centers the grid of cells and defaults to `true`. Set it to
     * `false` to start the grid at the start edge, such as for cells whose text
     * lines up with text outside the pattern.
     */
    $center: "ui-pattern--center",
    /**
     * Lays out the children on a grid of modules, where `$size` is the module.
     * Put an element with `patternCells` inside the pattern, around elements
     * with `patternCell` and `patternRow`. The grid is centered, unless
     * `$center` is `false`. The tiles start one gutter before the cells, so
     * lines run between them, and the gutter is the line thickness, or 1px for
     * a kind with no lines. Each cell repaints the surface of the pattern over
     * the lines: `$surface` if set, or else the layer color. So paint a
     * gradient or a photo with `$surface`, not with a background class. The
     * grid takes its width from the element, so give the element a width that
     * doesn't come from its content, such as a `w-*` class, when a flex or grid
     * parent would size it to its content. A cell needs `calc-size()` to round
     * its size to whole modules. A browser without it, such as Firefox or
     * Safari, keeps the pattern, and the cells hug their content, with a
     * quarter of a module above and below it, off the modules.
     */
    $cells: "ui-pattern--cells",
    /**
     * Paints a background under the pattern, as a value of the CSS `background`
     * property, such as a gradient or a photo. It paints over the layer color
     * of the element, and the text color still comes from the layer, so check
     * the contrast of the text on the surface. Cells repaint the same surface,
     * lined up with the pattern. It paints on the `::after` pseudo-element of
     * the element, and forced colors hide it. Use a data URL, a root-relative
     * path, or an absolute URL: a path-relative URL resolves against the style
     * sheet, not the page.
     */
    $surface(value?: string) {
      if (!value) return;
      return {
        class: [
          "ui-pattern--surface",
          // The surface needs a separate class too so forced colors can
          // override caller styles.
          "forced-colors:after:hidden",
        ],
        style: { "--pattern-surface": value },
      };
    },
    /**
     * Sets the color of the pattern, as a named color, such as `brand`, or any
     * CSS color. `$opacity` still applies. Defaults to the text color of the
     * layer.
     */
    $color(value?: ColorValues | (string & {})) {
      if (!value) return;
      if (includes(COLOR_VALUES, value)) return patternColorClasses[value];
      return { style: { "--pattern-color": value } };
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
      // Reuse the surrounding surface unless a layer variant paints a new one.
      // Ignore $fade here because it fades only the pattern.
      return getStructuralLayer({ ...variants, $fade: undefined });
    },
    $kind: "dots",
    $center(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      if (variants.$cells) return true;
      return defaultValue;
    },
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

/** Sets the empty modules before a cell or a row. */
function getSpaceStyle(value?: number) {
  if (value == null) return;
  return { style: { "--pattern-space": `${value}` } };
}

/**
 * The grid of modules that cells sit on, inside an element with `pattern` and
 * `$cells`. Its columns are one module wide, gutter included, and its width is
 * a whole number of module pairs, so the middle of the grid is a gutter. It's
 * centered on a whole pixel, or at the start edge when the pattern has
 * `$center` set to `false`. A child that isn't a cell or a row takes a whole
 * row, centered, at its own size. It has no surface, so the lines run behind
 * it, and the cells after it leave the modules unless its height is whole
 * modules minus one gutter, as the height of a cell is. So wrap content in a
 * cell.
 */
export const patternCells = cv({ class: "ui-pattern-cells" });

/**
 * A box on the grid of `patternCells` that rounds its width and height up to
 * whole modules, minus one gutter, so the lines of the pattern run around it.
 * Render an element with `patternCellSurface` and then an element with
 * `patternCellContent` inside it, and an element with `patternCellBoundingBox`
 * between them to outline the cell. The surface copies the background of the
 * pattern, so no element between the cell and the pattern may be positioned,
 * including the cell itself. Without `calc-size()`, the cell hugs its content.
 */
export const patternCell = cv({
  class: "ui-pattern-cell",
  variants: {
    /**
     * Places the content in the height of the cell, such as toward a related
     * cell above or below it. Defaults to `center`.
     */
    $align: {
      start: "ui-pattern-cell--align-start",
      center: "",
      end: "ui-pattern-cell--align-end",
    },
    /**
     * Places the cell in its row of the grid, and its content in the cell. A
     * centered cell rounds its width to two modules, so it stays centered. A
     * cell at the start or the end rounds to one module. A stretched cell fills
     * its row, and its content fills the cell, such as for a paragraph that
     * wraps at the end of the grid. Defaults to `center`.
     */
    $justify: {
      start: "ui-pattern-cell--justify-start",
      center: "",
      end: "ui-pattern-cell--justify-end",
      stretch: "ui-pattern-cell--justify-stretch",
    },
    /**
     * Sets the width of the cell in modules, such as for cards. Cells with
     * columns flow side by side from the start of the grid, and cells in the
     * same row of the grid take the height of the tallest one. To center them,
     * put them in a `patternRow`, where they keep their width. A span wider
     * than the grid overflows it, so pass a `var()` to change the span with a
     * container query.
     */
    $columns(value?: number | string) {
      if (value == null) return;
      const columns =
        typeof value === "number" ? `${Math.max(1, Math.trunc(value))}` : value;
      return {
        class: "ui-pattern-cell--columns",
        style: { "--pattern-columns": columns },
      };
    },
    /**
     * Sets the empty modules before the cell. It has no effect on a cell in a
     * row.
     */
    $space: getSpaceStyle,
    /**
     * Sets the room at the sides of the content. Numbers scale the spacing
     * token and round to a whole pixel. Strings pass through, such as `"0px"`.
     * Defaults to `4`.
     */
    $px(value?: string | number) {
      if (value == null) return;
      return { style: { "--pattern-cell-px": getPaddingValue(value) } };
    },
    /**
     * Sets the room above and below the content, as `$px` does. The rounding
     * already adds room when the content isn't whole modules tall. Defaults to
     * `0`.
     */
    $py(value?: string | number) {
      if (value == null) return;
      return { style: { "--pattern-cell-py": getPaddingValue(value) } };
    },
  },
  defaultVariants: {
    $align: "center",
    $justify: "center",
  },
});

/**
 * The surface of a cell: an empty element, hidden from assistive technologies,
 * that repaints the surface of the pattern over the lines and clips it to the
 * cell. A focus ring or a shadow that overflows the cell stays whole.
 */
export const patternCellSurface = cv({
  class: [
    "ui-pattern-cell-surface",
    // Use a class so forced colors hide the cell surface even with caller
    // styles.
    "forced-colors:before:hidden",
  ],
});

/**
 * The bounding box of a cell: an empty element, hidden from assistive
 * technologies, that draws a `boundingBox` around the cell. Its outline runs in
 * the gutter around the cell, so cells one gutter apart share a line, and
 * `$corners` puts a square on each corner. It sits in the box of the cell
 * beside the surface and the content, and isn't a positioned ancestor of the
 * surface, so a gradient of `$surface` still lines up. Its edge variants set
 * the color of the lines and the squares, and a bounding box with an edge color
 * paints over the ones around it.
 */
export const patternCellBoundingBox = cv({
  extend: [boundingBox],
  class: "ui-pattern-cell-bounding-box",
});

/**
 * The content of a cell: a block at its own width, placed in the cell with the
 * `$justify` of the cell, or as wide as a cell with columns. It places its
 * children in the height of the cell with the `$align` of the cell, and takes
 * the room and the rounding of the height.
 */
export const patternCellContent = cv({ class: "ui-pattern-cell-content" });

/**
 * Cells side by side on the grid of `patternCells`, one gutter apart. Each cell
 * rounds its width to one module, and the row rounds to two when it's centered,
 * so its last cell takes the spare module. A cell with columns keeps its width,
 * so the spare module stays empty after it. On a narrow grid, the cells wrap
 * onto lines that start at the start of the row.
 */
export const patternRow = cv({
  class: "ui-pattern-row",
  variants: {
    /**
     * Places the row in its row of the grid, as the `$justify` of a cell does.
     * Defaults to `center`.
     */
    $justify: {
      start: "ui-pattern-row--justify-start",
      center: "",
      end: "ui-pattern-row--justify-end",
    },
    /** Sets the empty modules before the row. */
    $space: getSpaceStyle,
  },
  defaultVariants: {
    $justify: "center",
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
    // Use a class so forced colors hide the halo even with caller styles.
    "forced-colors:before:hidden",
  ],
});
