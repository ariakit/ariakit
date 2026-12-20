import { cv } from "clava";
import { edge } from "./edge.ts";
import { isLayerColor } from "./layer.ts";
import { text } from "./text.ts";

/** A code chip that scales with the surrounding text. */
export const code = cv({
  extend: [edge, text],
  class: "ui-code",
  defaultVariants: {
    $font: "mono",
    // Inheriting line height stretches the line around the chip's own font
    // metrics. Tighten flex and block boxes while inline chips keep their font
    // box. Zero specificity lets line-height utilities win.
    $leading: "none",
    // Offset only neutral chips; transparent or colored chips keep their chosen
    // surface.
    $lightnessOffset(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      if (!variants.$layer) return;
      if (variants.$layer === "transparent") return false;
      if (isLayerColor(variants.$layer)) return false;
      return true;
    },
    $edgeWeight(defaultValue, variants) {
      // Without a layer, no edge channel reaches the ring. A raw edge keeps its
      // full alpha.
      if (!variants.$layer) return defaultValue;
      if (variants.$edgeRaw) return defaultValue;
      return defaultValue ?? 15;
    },
    $mix(defaultValue, variants) {
      if (!isLayerColor(variants.$layer)) return defaultValue;
      return defaultValue ?? 15;
    },
  },
  refine({ variants, addClass }) {
    // Neutral chips keep surrounding text colors, such as links. Colored and
    // inverted chips need the layer's contrast-adjusted text.
    if (variants.$invert) return;
    if (isLayerColor(variants.$layer)) return;
    addClass("text-inherit");
  },
});
