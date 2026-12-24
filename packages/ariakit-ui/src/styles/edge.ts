import { cv } from "clava";
import { includes } from "../utils/includes.ts";
import {
  CHROMA_VALUES,
  COLOR_VALUES,
  HUE_VALUES,
  getScaledStyleClass,
} from "../utils/styles.ts";
import type { ChromaValues, ColorValues, HueValues } from "../utils/styles.ts";
import { layer } from "./layer.ts";

export type EdgeColorValues = ColorValues;

const EDGE_WEIGHT_VALUES = [
  "adaptive",
  "light",
  "normal",
  "medium",
  "bold",
] as const;

export type EdgeWeightValues = (typeof EDGE_WEIGHT_VALUES)[number];

/**
 * Checks whether a value is one of the named colors accepted by the `$edge`
 * variant.
 */
export function isEdgeColor(value: unknown): value is EdgeColorValues {
  return includes(COLOR_VALUES, value);
}

/** Checks whether a value of the `$edge` variant sets an edge color. */
export function hasEdgeColor(value: unknown) {
  return value != null && value !== "unset";
}

/** Resolves an edge color for an inherited CSS channel. */
export function getEdgeColorValue(
  value?: EdgeColorValues | "unset" | (string & {}),
) {
  if (value == null) return;
  if (value === "unset") return;
  return isEdgeColor(value) ? `var(--color-${value})` : value;
}

/** Resolves named edge weights to their opacity on the 0–100 scale. */
export function getEdgeWeightValue(
  value?: EdgeWeightValues | "unset" | (string & {}) | number,
) {
  if (value == null) return;
  if (value === "unset") return;
  if (value === "") return;
  if (!includes(EDGE_WEIGHT_VALUES, value)) return value;
  const weights = { adaptive: 0, light: 5, normal: 10, medium: 20, bold: 40 };
  return weights[value];
}

/**
 * Edge colors derived from a layer on the same element. Edge channels do not
 * inherit.
 */
export const edge = cv({
  extend: [layer],
  variants: {
    /**
     * Sets the edge color. By default, it's based on the layer's background
     * color. Takes a named color, or any color value such as
     * `var(--color-green-500)`.
     */
    $edge: (value?: EdgeColorValues | "unset" | (string & {})) => {
      if (value == null) return;
      if (value === "unset") return;
      if (isEdgeColor(value)) {
        const valueMap = {
          canvas: "ak-edge-canvas",
          brand: "ak-edge-brand",
          secondary: "ak-edge-secondary",
          success: "ak-edge-success",
          warning: "ak-edge-warning",
          danger: "ak-edge-danger",
        } satisfies Record<EdgeColorValues, string>;
        return valueMap[value];
      }
      return {
        class: "ak-edge-color-(--edge-color)",
        style: { "--edge-color": value },
      };
    },
    /**
     * Uses full edge opacity without the default lightness push. Clears
     * component defaults for `$edgeWeight`, `$darkEdgeWeight`, `$edgePush`,
     * `$edgeLighten`, and `$edgeDarken`. Explicit values and global
     * `--contrast` adjustments still apply.
     */
    $edgeRaw: "ak-edge-raw",
    /**
     * Keeps the edge at 3:1 or more against the surface around the element, as
     * WCAG asks for the boundary of a control. With the default push, a neutral
     * edge raises its opacity. A neutral edge with `$edgeRaw` or a smaller
     * `$edgePush` keeps its color and can stay under the floor. An edge with a
     * color becomes solid and moves its lightness toward the floor. High
     * contrast mode raises the floor to 4.5:1, and disabled elements lower it.
     * A lighter `$edgeWeight` doesn't go under the floor, so turn the floor off
     * for a lighter edge.
     */
    $edgeContrast: "ak-edge-contrast",
    /**
     * Sets edge opacity from a named weight or a number (0–100). `adaptive`
     * shows the edge only in high-contrast mode, unless `$edgeContrast` keeps
     * it at the floor.
     */
    $edgeWeight: (
      value?: EdgeWeightValues | "unset" | (string & {}) | number,
    ) => {
      if (value == null) return;
      if (value === "unset") return;
      if (includes(EDGE_WEIGHT_VALUES, value)) {
        const valueMap = {
          adaptive: "ak-edge-0",
          light: "ak-edge-5",
          normal: "ak-edge-10",
          medium: "ak-edge-20",
          bold: "ak-edge-40",
        } satisfies Record<EdgeWeightValues, string>;
        return valueMap[value];
      }
      return getScaledStyleClass({
        value,
        allowZero: true,
        property: "--edge-alpha",
        class: "ak-edge-alpha-(--edge-alpha)",
      });
    },
    /**
     * Sets edge opacity on dark surfaces, in place of `$edgeWeight`. Takes a
     * named weight or a number (0–100). Table parts apply it to their own edge.
     * Unlike `$edgeWeight`, it isn't a default for the edges of nested cells,
     * but a row without a border still gives its edge to the grid lines of its
     * cells, except cells without a border that have a layer of their own, such
     * as pinned cells or cells with edge variants. It doesn't turn on the
     * automatic border of a row or cell.
     */
    $darkEdgeWeight: (
      value?: EdgeWeightValues | "unset" | (string & {}) | number,
    ) => {
      if (value == null) return;
      if (value === "unset") return;
      if (includes(EDGE_WEIGHT_VALUES, value)) {
        const valueMap = {
          adaptive: "ak-dark:ak-edge-0",
          light: "ak-dark:ak-edge-5",
          normal: "ak-dark:ak-edge-10",
          medium: "ak-dark:ak-edge-20",
          bold: "ak-dark:ak-edge-40",
        } satisfies Record<EdgeWeightValues, string>;
        return valueMap[value];
      }
      return getScaledStyleClass({
        value,
        allowZero: true,
        property: "--dark-edge-alpha",
        class: "ak-dark:ak-edge-alpha-(--dark-edge-alpha)",
      });
    },
    /**
     * Uses very dark edges on low-dark layers, typically for native-app-like
     * interfaces with dark surfaces and black or nearly black dividers.
     */
    $edgeDark:
      "ak-dark-low:ak-edge-push-[-0.28] ak-dark-low:ak-edge-alpha-[calc((1-l)*(1-l))]",
    /**
     * Pushes edge lightness to increase contrast with the layer. Defaults to
     * `100` for layer-derived edges and `0` for named or custom `$edge` colors.
     * Global `--contrast` still adjusts lightness. Use `$edgeRaw` to clear
     * component alpha and lightness defaults.
     */
    $edgePush: (value?: string | number) => {
      return getScaledStyleClass({
        value,
        property: "--edge-push",
        class: "ak-edge-push-(--edge-push)",
        allowZero: true,
      });
    },
    /** Lightens the edge color by the specified amount (0-100). */
    $edgeLighten: (value?: string | number) => {
      return getScaledStyleClass({
        value,
        property: "--edge-lighten",
        class: "ak-edge-lighten-(--edge-lighten)",
      });
    },
    /** Darkens the edge color by the specified amount (0-100). */
    $edgeDarken: (value?: string | number) => {
      return getScaledStyleClass({
        value,
        property: "--edge-darken",
        class: "ak-edge-darken-(--edge-darken)",
      });
    },
    /**
     * Sets the minimum lightness (0-100) of the edge color after all other edge
     * variants have been applied.
     */
    $edgeLightnessMin: (value?: string | number) => {
      return getScaledStyleClass({
        value,
        allowZero: true,
        property: "--edge-lightness-min",
        class: "ak-edge-min-(--edge-lightness-min)",
      });
    },
    /**
     * Sets the maximum lightness (0-100) of the edge color after all other edge
     * variants have been applied.
     */
    $edgeLightnessMax: (value?: string | number) => {
      return getScaledStyleClass({
        value,
        allowZero: true,
        property: "--edge-lightness-max",
        class: "ak-edge-max-(--edge-lightness-max)",
      });
    },
    /**
     * Sets the absolute chroma (0-40) of the edge color. Higher values mean
     * more saturated colors. Accepts either a named chroma like `"muted"`
     * (`5`), `"balanced"` (`15`), `"vivid"` (`22`), or `"neon"` (`32`), or a
     * numeric value like `40`.
     */
    $edgeChroma: (value?: ChromaValues | (string & {}) | number) => {
      if (includes(CHROMA_VALUES, value)) {
        const valueMap = {
          muted: "ak-edge-muted",
          balanced: "ak-edge-balanced",
          vivid: "ak-edge-vivid",
          neon: "ak-edge-neon",
        } satisfies Record<ChromaValues, string>;
        return valueMap[value];
      }
      return getScaledStyleClass({
        value,
        allowZero: true,
        property: "--edge-chroma",
        class: "ak-edge-c-(--edge-chroma)",
      });
    },
    /** Increases the edge chroma by the specified amount (0-40). */
    $edgeSaturate: (value?: string | number) => {
      return getScaledStyleClass({
        value,
        property: "--edge-saturate",
        class: "ak-edge-saturate-(--edge-saturate)",
      });
    },
    /** Decreases the edge chroma by the specified amount (0-40). */
    $edgeDesaturate: (value?: string | number) => {
      return getScaledStyleClass({
        value,
        property: "--edge-desaturate",
        class: "ak-edge-desaturate-(--edge-desaturate)",
      });
    },
    /**
     * Sets the minimum chroma (0-40) of the edge color after all other edge
     * variants have been applied.
     */
    $edgeChromaMin: (value?: ChromaValues | (string & {}) | number) => {
      if (includes(CHROMA_VALUES, value)) {
        const valueMap = {
          muted: "ak-edge-min-c-muted",
          balanced: "ak-edge-min-c-balanced",
          vivid: "ak-edge-min-c-vivid",
          neon: "ak-edge-min-c-neon",
        } satisfies Record<ChromaValues, string>;
        return valueMap[value];
      }
      return getScaledStyleClass({
        value,
        allowZero: true,
        property: "--edge-chroma-min",
        class: "ak-edge-min-c-(--edge-chroma-min)",
      });
    },
    /**
     * Sets the maximum chroma (0-40) of the edge color after all other edge
     * variants have been applied.
     */
    $edgeChromaMax: (value?: ChromaValues | (string & {}) | number) => {
      if (includes(CHROMA_VALUES, value)) {
        const valueMap = {
          muted: "ak-edge-max-c-muted",
          balanced: "ak-edge-max-c-balanced",
          vivid: "ak-edge-max-c-vivid",
          neon: "ak-edge-max-c-neon",
        } satisfies Record<ChromaValues, string>;
        return valueMap[value];
      }
      return getScaledStyleClass({
        value,
        allowZero: true,
        property: "--edge-chroma-max",
        class: "ak-edge-max-c-(--edge-chroma-max)",
      });
    },
    /**
     * Sets the exact hue of the edge color. Accepts a named hue like `"red"` or
     * `"blue"`, a color harmony like `"complementary"`, or a degree value like
     * `240`.
     */
    $edgeHue: (value?: HueValues | (string & {}) | number) => {
      if (value == null) return;
      if (value === "") return;
      if (includes(HUE_VALUES, value)) {
        const valueMap = {
          red: "ak-edge-red",
          orange: "ak-edge-orange",
          yellow: "ak-edge-yellow",
          green: "ak-edge-green",
          cyan: "ak-edge-cyan",
          blue: "ak-edge-blue",
          magenta: "ak-edge-magenta",
          complementary: "ak-edge-complementary",
          split1: "ak-edge-split1",
          split2: "ak-edge-split2",
          analogous1: "ak-edge-analogous1",
          analogous2: "ak-edge-analogous2",
          triadic1: "ak-edge-triadic1",
          triadic2: "ak-edge-triadic2",
          tetradic1: "ak-edge-tetradic1",
          tetradic2: "ak-edge-tetradic2",
          tetradic3: "ak-edge-tetradic3",
          square1: "ak-edge-square1",
          square2: "ak-edge-square2",
          square3: "ak-edge-square3",
        } satisfies Record<HueValues, string>;
        return valueMap[value];
      }
      return {
        class: "ak-edge-h-(--edge-hue)",
        style: { "--edge-hue": `${value}` },
      };
    },
  },
  defaultVariants: {
    // Clear component defaults that would override the raw color by stylesheet
    // order. Explicit caller values still apply.
    $edgeWeight(defaultValue, variants) {
      if (variants.$edgeRaw) return undefined;
      return defaultValue;
    },
    $darkEdgeWeight(defaultValue, variants) {
      if (variants.$edgeRaw) return undefined;
      return defaultValue;
    },
    $edgeLighten(defaultValue, variants) {
      if (variants.$edgeRaw) return undefined;
      return defaultValue;
    },
    $edgeDarken(defaultValue, variants) {
      if (variants.$edgeRaw) return undefined;
      return defaultValue;
    },
    $edgePush(defaultValue, variants) {
      if (variants.$edgeRaw) return undefined;
      if (defaultValue != null) return defaultValue;
      if (variants.$edge == null) return defaultValue;
      if (variants.$edge === "unset") return defaultValue;
      return 0;
    },
  },
});
