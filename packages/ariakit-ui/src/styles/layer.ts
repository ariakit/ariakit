import { cv } from "clava";
import type { VariantProps } from "clava";
import { includes } from "../utils/includes.ts";
import {
  CHROMA_VALUES,
  HUE_VALUES,
  getChromaStyleClass,
  getScaledStyleClass,
  getLightnessStyleClass,
  COLOR_VALUES,
} from "../utils/styles.ts";
import type { ChromaValues, HueValues, ColorValues } from "../utils/styles.ts";
import { ink } from "./ink.ts";

const DEFAULT_MIX_AMOUNT = 50;
const DEFAULT_FADE_AMOUNT = 50;

/** The amount of `$contrast` when it is `true`. */
export const DEFAULT_CONTRAST_AMOUNT = 30;

/**
 * The lightness of an inverted layer: a push far past the lightness range,
 * which the minimum and the maximum then bound. `$selectedInvert` of the
 * selected style recipe uses the same values.
 */
export const INVERT_LIGHTNESS = { push: 20, min: 23, max: 96 } as const;

/**
 * Checks whether `$layer` supplies a color rather than a boolean or
 * `"transparent"`.
 */
export function isLayerColor(
  value: VariantProps<typeof layer>["$layer"],
): value is ColorValues | (string & {}) {
  if (typeof value !== "string") return false;
  return value !== "transparent";
}

/**
 * Checks whether resolved layer variants paint a background before CSS state
 * overrides. A modifier can paint a transparent layer, but not a disabled one.
 */
export function hasLayerBackground(variants: VariantProps<typeof layer>) {
  if (!variants.$layer) return false;
  return layer.variantKeys.some((key) => {
    const value = variants[key];
    if (value == null) return false;
    if (value === false) return false;
    if (key === "$layer") {
      return value !== "transparent";
    }
    if (key === "$ink") return false;
    return isLayerModifier(key, value);
  });
}

/**
 * Resolves the `$layer` default of a part that only lays out content on the
 * surface around it, such as an icon slot or a table cell. The part gets no
 * layer, and skips its color calculations, unless a layer variant would paint
 * it. Its text and edge colors then come from the element around it. A recipe
 * that adds a state, or a border that needs the part's own edge color, keeps
 * `"transparent"` instead.
 */
export function getStructuralLayer(variants: VariantProps<typeof layer>) {
  // Test the modifiers on a transparent layer, because `$layer` can hold the
  // `true` default of `layer` or the result of an earlier pass.
  if (hasLayerBackground({ ...variants, $layer: "transparent" })) {
    return "transparent";
  }
  return false;
}

/**
 * Checks whether resolved layer variants get the automatic chroma cap of
 * `layer`, which loses chroma near white and black.
 */
export function hasAutoChromaMax(variants: VariantProps<typeof layer>) {
  if (variants.$chromaMax !== undefined) return false;
  if (!variants.$layer) return false;
  // The cap marks the layer as modified, so it applies only where a color or
  // another modifier already does. A bare layer keeps the parent color and
  // contrast bias, and a transparent one stays unpainted. A fade moves the
  // color only toward the parent, so it needs no cap. A style recipe that
  // extends this one can also give `$fade` another meaning.
  const $layer = variants.$layer === true ? "transparent" : variants.$layer;
  return hasLayerBackground({ ...variants, $layer, $fade: undefined });
}

// Recipes check layer modifiers on every pass, and most values repeat.
const layerModifierCache = new Map<string, boolean>();

/** Checks whether a layer variant value adds a class. */
function isLayerModifier(key: string, value: string | number | boolean) {
  const cacheKey = `${key}:${typeof value}:${value}`;
  const cached = layerModifierCache.get(cacheKey);
  if (cached !== undefined) return cached;
  const result = !!layer.class({ $layer: false, [key]: value });
  // Bound the cache for callers that pass a continuous range of values.
  if (layerModifierCache.size >= 500) {
    layerModifierCache.clear();
  }
  layerModifierCache.set(cacheKey, result);
  return result;
}

/**
 * A background color context with adaptive text contrast and color modifiers.
 */
export const layer = cv({
  extend: [ink],
  variants: {
    /**
     * Sets the base background and color context. `true` inherits the parent
     * color; a color sets it directly. `"transparent"` keeps the context
     * without a background until a modifier changes it. `false` disables the
     * layer.
     */
    $layer(value?: "transparent" | ColorValues | (string & {}) | boolean) {
      if (!value) return;
      if (value === true) {
        return "ak-layer";
      }
      const mapValues = [...COLOR_VALUES, "transparent"] as const;
      if (includes(mapValues, value)) {
        const colorMap = {
          transparent: "ak-layer ak-layer-transparent",
          canvas: "ak-layer ak-layer-canvas",
          brand: "ak-layer ak-layer-brand",
          secondary: "ak-layer ak-layer-secondary",
          success: "ak-layer ak-layer-success",
          warning: "ak-layer ak-layer-warning",
          danger: "ak-layer ak-layer-danger",
        } satisfies Record<(typeof mapValues)[number], string>;
        return colorMap[value];
      }
      return {
        class: "ak-layer ak-layer-color-(--layer-color)",
        style: { "--layer-color": value },
      };
    },
    /** Inverts the layer's base background color. */
    $invert: "[--layer-lightness-multiplier:2]",
    /**
     * Adjusts lightness by a maximum offset (0–20), reduced at high contrast to
     * protect text contrast. Use `$lightnessPush` for a minimum shift. `0` pins
     * parent lightness and marks the layer as modified; `false` does neither.
     */
    $lightnessOffset(value?: string | number | boolean) {
      return getLightnessStyleClass({
        value,
        allowZero: true,
        property: "--layer-lightness-offset",
        class: "ak-layer-offset-(--layer-lightness-offset)",
      });
    },
    /**
     * Adjusts lightness by a minimum shift (0–20), increased at high contrast
     * to separate the layer from its parent. Use `$lightnessOffset` for a
     * maximum offset.
     */
    $lightnessPush(value?: string | number | boolean) {
      return getLightnessStyleClass({
        value,
        property: "--layer-lightness-push",
        class: "ak-layer-push-(--layer-lightness-push)",
      });
    },
    /**
     * Lightens the layer by the specified amount (0-20). When set to `true`, it
     * lightens the layer by one step.
     */
    $lighten(value?: string | number | boolean) {
      return getLightnessStyleClass({
        value,
        property: "--layer-lighten",
        class: "ak-layer-lighten-(--layer-lighten)",
      });
    },
    /**
     * Darkens the layer by the specified amount (0-20). When set to `true`, it
     * darkens the layer by one step.
     */
    $darken(value?: string | number | boolean) {
      return getLightnessStyleClass({
        value,
        property: "--layer-darken",
        class: "ak-layer-darken-(--layer-darken)",
      });
    },
    /**
     * Sets the minimum lightness (0-100) of the background color after all
     * other layer variants have been applied.
     */
    $lightnessMin(value?: string | number | null) {
      return getScaledStyleClass({
        value,
        allowZero: true,
        property: "--layer-lightness-min",
        class: "ak-layer-min-(--layer-lightness-min)",
      });
    },
    /**
     * Sets the maximum lightness (0-100) of the background color after all
     * other layer variants have been applied.
     */
    $lightnessMax(value?: string | number | null) {
      return getScaledStyleClass({
        value,
        allowZero: true,
        property: "--layer-lightness-max",
        class: "ak-layer-max-(--layer-lightness-max)",
      });
    },
    /**
     * Sets the absolute chroma (0-40) of the background color. Higher values
     * mean more saturated colors. Accepts either a named chroma like `"muted"`
     * (`5`), `"balanced"` (`15`), `"vivid"` (`22`), or `"neon"` (`32`), or a
     * numeric value like `40`.
     */
    $chroma(value?: ChromaValues | (string & {}) | number) {
      if (includes(CHROMA_VALUES, value)) {
        const valueMap = {
          muted: "ak-layer-muted",
          balanced: "ak-layer-balanced",
          vivid: "ak-layer-vivid",
          neon: "ak-layer-neon",
        } satisfies Record<ChromaValues, string>;
        return valueMap[value];
      }
      return getScaledStyleClass({
        value,
        allowZero: true,
        property: "--layer-chroma",
        class: `ak-layer-c-(--layer-chroma)`,
      });
    },
    /**
     * Sets the minimum chroma (0-40) of the background color after all other
     * layer variants have been applied.
     */
    $chromaMin(value?: ChromaValues | (string & {}) | number) {
      if (includes(CHROMA_VALUES, value)) {
        const valueMap = {
          muted: "ak-layer-min-c-muted",
          balanced: "ak-layer-min-c-balanced",
          vivid: "ak-layer-min-c-vivid",
          neon: "ak-layer-min-c-neon",
        } satisfies Record<ChromaValues, string>;
        return valueMap[value];
      }
      return getScaledStyleClass({
        value,
        allowZero: true,
        property: "--layer-chroma-min",
        class: `ak-layer-min-c-(--layer-chroma-min)`,
      });
    },
    /**
     * Caps background chroma (0–40) after other modifiers. `auto` follows
     * lightness so a fully light layer becomes white instead of a saturated
     * color. It's the default on colored layers and on layers that a modifier
     * other than `$fade` changes. `null` removes the cap.
     */
    $chromaMax(value?: ChromaValues | "auto" | (string & {}) | number | null) {
      const mapValues = [...CHROMA_VALUES, "auto"] as const;
      if (includes(mapValues, value)) {
        const valueMap = {
          muted: "ak-layer-max-c-muted",
          balanced: "ak-layer-max-c-balanced",
          vivid: "ak-layer-max-c-vivid",
          neon: "ak-layer-max-c-neon",
          auto: "ak-layer-max-c-auto",
        } satisfies Record<(typeof mapValues)[number], string>;
        return valueMap[value];
      }
      return getScaledStyleClass({
        value,
        allowZero: true,
        property: "--layer-chroma-max",
        class: `ak-layer-max-c-(--layer-chroma-max)`,
      });
    },
    /**
     * Increases the background color's chroma by the specified amount (0-40).
     * When set to `true`, it increases the chroma by one step. It's capped by
     * `$chromaMax`.
     */
    $saturate(value?: string | number | boolean) {
      return getChromaStyleClass({
        value,
        property: "--layer-saturate",
        class: "ak-layer-saturate-(--layer-saturate)",
      });
    },
    /**
     * Decreases the background color's chroma by the specified amount (0-40).
     * When set to `true`, it decreases the chroma by one step. It's capped by
     * `$chromaMin`.
     */
    $desaturate(value?: string | number | boolean) {
      return getChromaStyleClass({
        value,
        property: "--layer-desaturate",
        class: "ak-layer-desaturate-(--layer-desaturate)",
      });
    },
    /**
     * Sets the exact hue of the background color. Accepts a named hue like
     * `"red"` or `"blue"`, a color harmony like `"complementary"`, or a degree
     * value like `240`.
     */
    $hue(value?: HueValues | (string & {}) | number) {
      if (value == null) return;
      if (value === "") return;
      if (includes(HUE_VALUES, value)) {
        const valueMap = {
          red: "ak-layer-red",
          orange: "ak-layer-orange",
          yellow: "ak-layer-yellow",
          green: "ak-layer-green",
          cyan: "ak-layer-cyan",
          blue: "ak-layer-blue",
          magenta: "ak-layer-magenta",
          complementary: "ak-layer-complementary",
          split1: "ak-layer-split1",
          split2: "ak-layer-split2",
          analogous1: "ak-layer-analogous1",
          analogous2: "ak-layer-analogous2",
          triadic1: "ak-layer-triadic1",
          triadic2: "ak-layer-triadic2",
          tetradic1: "ak-layer-tetradic1",
          tetradic2: "ak-layer-tetradic2",
          tetradic3: "ak-layer-tetradic3",
          square1: "ak-layer-square1",
          square2: "ak-layer-square2",
          square3: "ak-layer-square3",
        } satisfies Record<HueValues, string>;
        return valueMap[value];
      }
      return {
        class: `ak-layer-h-(--layer-hue)`,
        style: { "--layer-hue": `${value}` },
      };
    },
    /**
     * Increases the contrast between the current layer and its parent. `true`
     * (30) keeps at least a 3:1 contrast ratio, and each further 30 multiplies
     * the ratio by 3. Lower values give a separation without that guarantee.
     */
    $contrast(value?: string | number | boolean) {
      return getScaledStyleClass({
        value,
        defaultValue: DEFAULT_CONTRAST_AMOUNT,
        property: "--layer-contrast",
        class: "ak-layer-contrast ak-layer-contrast-(--layer-contrast)",
      });
    },
    /**
     * Sets how much the background color blends with the parent layer, as a
     * percentage. Setting it to `true` means a 50% blend.
     */
    $mix: (value?: string | number | boolean) => {
      return getScaledStyleClass({
        value,
        defaultValue: DEFAULT_MIX_AMOUNT,
        unit: "%",
        property: "--layer-mix",
        class: "ak-layer-mix ak-layer-mix-amount-(--layer-mix)",
      });
    },
    /**
     * Fades the background color toward the parent layer, as a percentage.
     * Unlike `$mix`, it applies after the lightness offset, push, and bounds,
     * so it can fade an inverted surface. Setting it to `true` means a 50%
     * fade.
     */
    $fade: (value?: string | number | boolean) => {
      return getScaledStyleClass({
        value,
        defaultValue: DEFAULT_FADE_AMOUNT,
        unit: "%",
        property: "--layer-fade",
        class: "ak-layer-fade-(--layer-fade)",
      });
    },
  },
  defaultVariants: {
    $layer: true,
    $lightnessOffset(defaultValue, variants) {
      if (variants.$invert) return false;
      return defaultValue;
    },
    $lightnessPush(defaultValue, variants) {
      if (variants.$invert) return INVERT_LIGHTNESS.push;
      return defaultValue;
    },
    $lightnessMin(defaultValue, variants) {
      if (variants.$invert) return INVERT_LIGHTNESS.min;
      return defaultValue;
    },
    $lightnessMax(defaultValue, variants) {
      if (variants.$invert) return INVERT_LIGHTNESS.max;
      return defaultValue;
    },
  },
  // Lose chroma near white and black, so a light surface on a tinted layer
  // reads white or a pale tint instead of a saturated color. Refine adds the
  // class once the variants settle, which costs less than a default that
  // changes between passes.
  refine({ variants, addClass }) {
    if (!hasAutoChromaMax(variants)) return;
    addClass("ak-layer-max-c-auto");
  },
});
