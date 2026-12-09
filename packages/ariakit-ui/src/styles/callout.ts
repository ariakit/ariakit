import { cv } from "clava";
import type { GapValue } from "../utils/styles.ts";
import { isLayerColor } from "./layer.ts";
import {
  getGapYClass,
  slotFrame,
  slotFrameContent,
  slotFrameSlot,
  slotFrameText,
} from "./slot-frame.ts";
import { tint } from "./tint.ts";

/**
 * A static box for a note, a tip, or a warning beside the text around it. It is
 * a slot frame, so an icon in a `calloutSlot` centers on the first line and
 * sits as far from the start edge as from the top. Put the title and the body
 * in a `calloutContent` column. The tint colors the icon and the title, and
 * text components in the body, such as links, lean toward the same color. Plain
 * body text keeps the color of the text around it. Set `$layer` to a color,
 * such as `warning`, to tint the box with it.
 */
export const callout = cv({
  // The tint supplies the mix and the text colors of each kind.
  extend: [slotFrame, tint],
  class: "ui-callout",
  variants: {
    /**
     * Sets how the callout is painted. `tint` blends the `$layer` color into
     * the parent surface, with an edge and a colored icon and title. `solid`
     * fills the callout with the `$layer` color, which defaults to `brand`.
     * Each one only changes the default of other variants, so these still
     * override it.
     * @default "tint"
     */
    $kind: { tint: "", solid: "" },
    /**
     * Sets the gap between the title and the blocks of the body. `auto` and
     * `true` are `0.625em`, so paragraphs, lists, and code blocks stay apart at
     * any text size. Other values work as in the slot frame `$gapY`.
     * @default "auto"
     */
    $gapY(value?: GapValue) {
      // Replace the inherited gap variant instead of adding a competing
      // --gap-y. The content column reads it.
      return getGapYClass(value, "ui-callout--gap-y-auto", "");
    },
  },
  defaultVariants: {
    $kind: "tint",
    $layer(defaultValue, variants) {
      // Replace only frame's transparent default; preserve explicit colors.
      if (defaultValue !== "transparent") return defaultValue;
      return variants.$kind === "solid" ? "brand" : true;
    },
    $rounded: "xl",
    $p: 3,
    $border(defaultValue, variants) {
      if (variants.$kind === "solid") return defaultValue;
      return defaultValue ?? true;
    },
    $edgeWeight(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      if (variants.$kind === "solid") return defaultValue;
      if (variants.$edgeRaw) return defaultValue;
      // Colored callouts keep a tinted edge; neutral callouts show it only at
      // high contrast.
      if (isLayerColor(variants.$layer)) return "medium";
      return "adaptive";
    },
    $edge(defaultValue, variants) {
      if (!isLayerColor(variants.$layer)) return defaultValue;
      return defaultValue ?? variants.$layer;
    },
    $edgeHue(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      if (!isLayerColor(variants.$layer)) return defaultValue;
      // Copy the layer hue unless the caller chose a different edge color. The
      // computed $edge may not be resolved yet.
      if (variants.$edge != null && variants.$edge !== variants.$layer) {
        return defaultValue;
      }
      return variants.$hue;
    },
    $lightnessOffset(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      if (variants.$kind === "solid") return defaultValue;
      // Only neutral callouts shift away from their parent surface.
      if (variants.$layer === "transparent") return false;
      if (isLayerColor(variants.$layer)) return false;
      return true;
    },
  },
  refine({ variants, addClass }) {
    if (variants.$kind === "solid") return;
    if (!isLayerColor(variants.$layer)) return;
    if (variants.$edgeRaw) return;
    if (variants.$edgeLightnessMin != null) return;
    if (variants.$edgeLightnessMax != null) return;
    // Keep low-contrast hues such as yellow distinct from their tinted surface
    // with a minimum 40-point lightness difference.
    addClass("ak-light:ak-edge-max-l-60 ak-dark:ak-edge-min-l-60");
  },
});

/**
 * The icon of a callout. It centers on the first line of the title, or of the
 * body when there is no title. Pass `aria-hidden` when the title or a hidden
 * word already says what the icon shows.
 */
export const calloutSlot = slotFrameSlot;

/**
 * The column of a callout that holds the title and the body. It fills the free
 * space next to the icon and keeps the gap of `$gapY` between its blocks.
 */
export const calloutContent = cv({
  extend: [slotFrameContent],
});

/**
 * The title of a callout. The tint of the callout colors it. `$show={false}`
 * hides it for sighted readers only.
 */
export const calloutTitle = cv({
  extend: [slotFrameText],
  defaultVariants: {
    $weight: "medium",
  },
});
