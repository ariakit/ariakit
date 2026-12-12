import { cv } from "clava";
import { includes } from "../utils/includes.ts";
import type { GapValue } from "../utils/styles.ts";
import {
  getGapLength,
  getPaddingValue,
  getSpacingValue,
  isAutoGap,
} from "../utils/styles.ts";
import { edge } from "./edge.ts";

const ROUNDED_VALUES = [
  "none",
  "xs",
  "sm",
  "md",
  "lg",
  "xl",
  "2xl",
  "3xl",
  "4xl",
  "full",
] as const;

export type FrameRoundedValue = (typeof ROUNDED_VALUES)[number] | "unset";

/**
 * Resolves named radii and CSS lengths or expressions. Extenders that replace
 * `$rounded` must call this for values they do not handle.
 */
export function getFrameRoundedClass(
  value?: FrameRoundedValue | (string & {}),
) {
  if (value == null) return;
  // Use "unset" to avoid an implicit false default that would prevent
  // downstream computed fallbacks.
  if (value === "unset") return;
  if (includes(ROUNDED_VALUES, value)) {
    const valueMap = {
      none: "ak-frame-none",
      xs: "ak-frame-xs",
      sm: "ak-frame-sm",
      md: "ak-frame-md",
      lg: "ak-frame-lg",
      xl: "ak-frame-xl",
      "2xl": "ak-frame-2xl",
      "3xl": "ak-frame-3xl",
      "4xl": "ak-frame-4xl",
      full: "ak-frame-full",
    } satisfies Record<Exclude<FrameRoundedValue, "unset">, string>;
    return valueMap[value];
  }
  // Ignore unknown named steps; accept lengths, percentages, and expressions.
  if (!/[(.\d%]/.test(value)) return;
  return {
    class: "ak-frame-(--frame-radius)",
    style: { "--frame-radius": value },
  };
}

export type FramePaddingValue = "unset" | "none" | (string & {}) | number;

/**
 * Resolves frame padding from a number of spacing steps or a CSS length or
 * expression. Extenders that set frame padding from another variant must call
 * this.
 */
export function getFramePaddingClass(value?: FramePaddingValue) {
  if (value == null) return;
  if (value === "unset") return;
  if (value === "none") return "ak-frame-p-0";
  return {
    class: "ak-frame-p-(--frame-padding)",
    style: { "--frame-padding": getPaddingValue(value) },
  };
}

/**
 * Resolves the gap between frame children. The frame publishes it as
 * `--ak-frame-gap`, so rules on the frame and its descendants can read the gap
 * that applies. `auto` is the frame padding. Extenders that replace `$gap` must
 * call this for values they do not handle.
 */
export function getFrameGapClass(value?: GapValue) {
  if (isAutoGap(value)) return "ak-frame-gap-(--ak-frame-padding)";
  const length = getGapLength(value);
  if (length == null) return;
  return {
    class: "ak-frame-gap-(--frame-gap)",
    style: { "--frame-gap": length },
  };
}

/**
 * Frame geometry and concentric corners without a background layer. Use `frame`
 * when the element also needs layer and edge colors.
 */
export const frameBase = cv({
  variants: {
    /**
     * Enables the frame system, which allows you to set the element's radius,
     * padding, margin, borders, and concentric-radius layout.
     */
    $frame: "ak-frame",
    /**
     * Fills the parent frame's content box, collapses shared borders, and
     * matches its corners. The parent's `$orientation` controls rounding. Use
     * `$frameStart` and `$frameEnd` when DOM order does not identify the outer
     * corners.
     */
    $cover: "ak-frame-cover",
    /**
     * Sets the frame flow direction. This affects how nested `$cover` frames
     * are rounded.
     */
    $orientation: {
      unset: "",
      horizontal: "ak-frame-row",
      vertical: "ak-frame-col",
    },
    /**
     * Marks the first `$cover` frame in the parent's flow for corner rounding.
     * Use when another DOM child precedes the first visible frame.
     */
    $frameStart: "ak-frame-start",
    /**
     * Marks the last `$cover` frame in the parent's flow for corner rounding.
     * Use when another DOM child follows the last visible frame.
     */
    $frameEnd: "ak-frame-end",
    /**
     * Sets the radius from a named step, CSS length, or expression. Nested
     * frames stay concentric unless `$forceRounded` is set. A nested frame that
     * is more than half the parent radius from the parent edge moves to this
     * radius, which it reaches at twice the parent radius, or at the parent
     * radius for a pill.
     */
    $rounded(value?: FrameRoundedValue | (string & {})) {
      return getFrameRoundedClass(value);
    },
    /**
     * Forces the element to use the `$rounded` value exactly for its radius,
     * regardless of the parent frame context. With `$innerRounded`, the radius
     * is the `$rounded` value plus the padding and the border.
     */
    $forceRounded: "ak-frame-force",
    /**
     * Makes `$rounded` the radius of the frames inside: the frame adds its
     * padding and border to it, so a frame at its padding edge gets that
     * radius. A frame inside with a larger radius can get more when the padding
     * is large. A radius of zero, as in a square theme, adds nothing, and the
     * margin never counts. The frame still stays concentric with its parent
     * frame unless `$forceRounded` is set.
     * @example
     * // The items keep the md radius.
     * <Frame $rounded="md" $innerRounded $p={2} $border>
     */
    $innerRounded: "ak-frame-inner",
    /**
     * Sets frame padding. Numbers scale the spacing token and round to a whole
     * pixel; strings pass through as raw lengths or expressions. Values below
     * twice the frame radius affect nested corner rounding. In a text frame,
     * such as a button, a number adds to the room that the text keeps at its
     * sides, so `0` keeps that room. `none` removes it too, so the content
     * lines up with the edge.
     * @example
     * // No block padding. The text keeps room at its sides.
     * <Button $p={0}>Add item</Button>
     * // No padding. The text starts at the edge.
     * <Button $p="none">Add item</Button>
     */
    $p(value?: FramePaddingValue) {
      return getFramePaddingClass(value);
    },
    /**
     * Sets frame margin. The margin adds to the parent padding and border in
     * the distance that sets the nested corner rounding.
     */
    $m(value?: "unset" | (string & {}) | number) {
      if (value == null) return;
      if (value === "unset") return;
      return {
        class: "ak-frame-m-(--frame-margin)",
        style: { "--frame-margin": getSpacingValue(value) },
      };
    },
    /**
     * Sets the gap between children and publishes it as `--ak-frame-gap`.
     * `true` and `auto` use the frame padding, so the gap follows `$p`. `false`
     * and `0` remove the gap, and `unset` leaves it to the CSS. Numbers scale
     * the spacing token and round to a whole pixel, like `$p`; strings pass
     * through as raw lengths or expressions. The gap applies only to a flex or
     * grid element, and a gap class on the element replaces it.
     */
    $gap(value?: GapValue) {
      return getFrameGapClass(value);
    },
    /**
     * Specifies how the border is rendered. Setting it to `auto` uses either a
     * border or a ring, depending on the parent layer's lightness. `appearance`
     * draws a ring when the parent layer is light and a border when it is dark,
     * without the swap that `auto` makes for a lightened or darkened layer.
     */
    $borderType: {
      unset: "",
      auto: "ak-frame-bordering-(--border-width)",
      appearance:
        "ak-light:ak-frame-ring-(--border-width) ak-dark:ak-frame-border-(--border-width)",
      border: "ak-frame-border-(--border-width)",
      ring: "ak-frame-ring-(--border-width)",
      // Inset shadows disappear in forced colors; use a real border with the
      // requested width and geometry.
      inset:
        "ring-(length:--border-width) ring-inset forced-colors:ak-frame-border-(--border-width)",
      dashed: "ak-frame-border-(--border-width) border-dashed",
      dotted: "ak-frame-border-(--border-width) border-dotted",
    },
    /**
     * Sets the border width in pixels. `true` uses `1px`; a string is a CSS
     * length or expression, such as a custom property that an ancestor sets;
     * `inherit` uses the parent frame's width and color. With `$cover`,
     * `inherit` draws a border that covers a parent ring it lies on and paints
     * the parent layer beneath it, so it looks like the ring when the parent
     * layer matches the surface around the parent. `false` removes the border
     * even with an inherited width or explicit `$borderType`.
     */
    $border(value?: "inherit" | boolean | (string & {}) | number) {
      if (value == null) return;
      // Reset inherited width so $borderType and descendants cannot restore an
      // ancestor's border.
      if (value === false) {
        return { style: { "--border-width": "0px" } };
      }
      if (value === "inherit") {
        return "ak-frame-bordering-inherit ak-edge-inherit";
      }
      if (value === true) {
        value = 1;
      }
      if (typeof value === "string") {
        return { style: { "--border-width": value } };
      }
      return { style: { "--border-width": `${value}px` } };
    },
    /**
     * Draws a border only on the sides that face a sibling in the parent's
     * flow, which the parent's `$orientation` sets. The first frame omits its
     * start side and the last frame omits its end side, so a `$cover` frame
     * leaves the parent edge as it is. `true` uses `1px`; a number sets the
     * width in pixels; `inherit` uses the parent frame's width and color. Use
     * it in place of `$border`, not with it.
     */
    $divide(value?: "inherit" | boolean | number) {
      if (value == null) return;
      if (value === false) return;
      if (value === "inherit") {
        return "ak-frame-divide-inherit ak-edge-inherit";
      }
      if (value === true) return "ak-frame-divide";
      return {
        class: "ak-frame-divide-(--divide-width)",
        style: { "--divide-width": `${value}px` },
      };
    },
    /**
     * Sets the line style of the `$divide` border. `$borderType` does not apply
     * to it.
     */
    $divideType: {
      solid: "",
      dashed: "border-dashed",
      dotted: "border-dotted",
    },
  },
  defaultVariants: {
    $frame: true,
    $borderType(defaultValue, variants) {
      if (variants.$border === "inherit") {
        return "unset";
      }
      // Remove zero-width shadows too; Firefox can render them as faint corner
      // arcs.
      if (variants.$border === false) {
        return "unset";
      }
      if (defaultValue !== undefined) {
        return defaultValue;
      }
      if (variants.$border) {
        return "auto";
      }
      return defaultValue;
    },
  },
  refine({ variants, addClass }) {
    if (variants.$border !== "inherit") return;
    if (!variants.$cover) return;
    // A cover frame lies on the parent edge. A border covers a parent ring and
    // paints the parent layer beneath it, so the edge keeps one color when that
    // layer matches the surface around the parent. Without an inherited edge,
    // such as on a shell seam, this class paints nothing.
    addClass("ak-frame-backdrop");
  },
});

/** Checks whether the edge color comes from the parent frame. */
function inheritsEdge(variants: { $border?: unknown; $divide?: unknown }) {
  return variants.$border === "inherit" || variants.$divide === "inherit";
}

/** Frame geometry with a layer and adaptive edge colors. */
export const frame = cv({
  extend: [edge, frameBase],
  defaultVariants: {
    // Provide text and edge colors without painting over the parent surface.
    // Use $layer: true or a color for a resting surface.
    $layer: "transparent",
    // These defaults must live here: edge's computed defaults cannot read
    // frame's $border variant.
    $edge(defaultValue, variants) {
      if (inheritsEdge(variants)) {
        return "unset";
      }
      return defaultValue;
    },
    $edgeWeight(defaultValue, variants) {
      if (inheritsEdge(variants)) {
        return "unset";
      }
      return defaultValue;
    },
    $darkEdgeWeight(defaultValue, variants) {
      if (inheritsEdge(variants)) {
        return "unset";
      }
      return defaultValue;
    },
    // The contrast floor would make an inherited edge solid, and an element
    // without a border has no boundary to keep at 3:1.
    $edgeContrast(defaultValue, variants) {
      if (inheritsEdge(variants)) return false;
      if (variants.$border === false) return false;
      return defaultValue;
    },
  },
});
