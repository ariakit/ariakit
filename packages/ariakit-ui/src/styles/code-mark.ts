import { cv } from "clava";
import { edge } from "./edge.ts";

// Server code calls these style recipes to write HTML, so they are apart from
// the ones of Code Block. Their CSS comes with Code Block, which needs Ariakit
// Plus.

/**
 * A marked line in a `codeBlockScroller`, which `highlight` applies to the
 * lines it marks. The line is a layer, so the tokens on it adapt to its
 * background. A bar at the start marks it without color alone. Its brand edge
 * keeps 3:1 against the code, or 4.5:1 and a wider bar in high contrast mode,
 * where dotted edges also mark the top and the bottom of each run of lines.
 */
export const codeBlockMarkedLine = cv({
  extend: [edge],
  class: "highlighted ui-code-block-marked-line after:ak-layer",
  defaultVariants: {
    $layer: "brand",
    // Keep the brand tint near white and black too, where a layer drops its
    // chroma by default.
    $chromaMax: null,
    $mix: 15,
    $edge: "brand",
    $edgeRaw: true,
    $edgeContrast: true,
  },
});

/**
 * Marked text in a `codeBlockScroller`, which `highlight` applies to the text
 * it marks. The mark is a layer with a ring, a step off the line. A negative
 * margin takes back its padding, so the text doesn't move.
 */
export const codeBlockMarkedText = cv({
  extend: [edge],
  class: "highlighted-word ui-code-block-marked-text",
  variants: {
    /**
     * Marks text in one token with colors, inside the element of that token.
     * The mark mixes the color of the token into the line, with an edge of that
     * color, and it keeps the text color of the token. The layer of the line
     * decides which theme color applies, as it does for the tokens.
     */
    $token: [
      // Keep the token colors as classes so they override `ink`, `layer` and
      // `edge` respectively.
      "text-inherit",
      "ak-light:ak-layer-color-(--shiki-light)",
      "ak-dark:ak-layer-color-(--shiki-dark)",
      "ak-light:ak-edge-color-(--shiki-light)",
      "ak-dark:ak-edge-color-(--shiki-dark)",
    ],
  },
  defaultVariants: {
    // Keep the tint of the line near white and black too, where a layer drops
    // its chroma by default.
    $chromaMax: null,
    $lightnessOffset(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      if (variants.$token) return 0;
      return true;
    },
    $mix(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      if (!variants.$token) return defaultValue;
      return 10;
    },
    $edgeWeight(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      if (variants.$token) return "medium";
      return 25;
    },
  },
});
