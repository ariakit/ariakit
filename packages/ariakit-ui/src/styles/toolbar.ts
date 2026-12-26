import type { VariantProps } from "clava";
import { cv } from "clava";
import {
  button,
  buttonGroup,
  buttonLabel,
  buttonSeparator,
  buttonSlot,
} from "./button.ts";
import { hasLayerBackground, isLayerColor } from "./layer.ts";

/** Whether the toolbar paints a surface or a border around its items. */
function hasToolbarSurface(variants: VariantProps<typeof buttonGroup>) {
  if (variants.$border) return true;
  return hasLayerBackground(variants);
}

/**
 * A row or column of controls that the arrow keys move through, such as the
 * formatting controls of an editor. The toolbar is flush by default: it has no
 * surface, border, or padding, so its items line up with the content around it.
 * Frame variants, such as `$border` or `$layer` with `$darken`, give it a
 * surface, and it then pads its items like a button group. `$size` sets the
 * text size of the items, and their padding and the space around separators
 * follow it. `$layout="vertical"` stacks the items, and `$layout="wrap"` moves
 * the items that don't fit to the next row.
 */
export const toolbar = cv({
  extend: [buttonGroup],
  class: "ui-toolbar",
  defaultVariants: {
    $gap: 1,
    $joined: false,
    $p(defaultValue, variants) {
      if (hasToolbarSurface(variants)) return defaultValue;
      return 0;
    },
  },
});

/**
 * A control in a toolbar. A pressed, checked, or selected item has an inverted
 * surface: dark on a light page and light on a dark one. A `$selectedLayer`
 * color, such as `$selectedLayer="brand"`, replaces it with that color, and
 * `$selectedInvert={false}` turns it off.
 */
export const toolbarItem = cv({
  extend: [button],
  defaultVariants: {
    $selectedInvert(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      // With $selectedInvert, the color of $selectedLayer would invert too.
      return !isLayerColor(variants.$selectedLayer);
    },
  },
});

/**
 * A named group of items in a toolbar, such as the text styles of an editor. It
 * has no surface of its own: its items keep the gap of the toolbar, and a
 * `toolbarSeparator` marks where the group starts and ends.
 */
export const toolbarGroup = cv({
  extend: [buttonGroup],
  defaultVariants: {
    $p: 0,
    $gap: "var(--toolbar-gap)",
    $joined: false,
  },
});

/**
 * A line between the groups of a toolbar. The line is as far from the icon on
 * each side as two icons in a group are from each other, for each `$size` of
 * the toolbar. In a vertical toolbar, it is a short horizontal line.
 */
export const toolbarSeparator = cv({
  extend: [buttonSeparator],
  class: "ui-toolbar-separator",
  defaultVariants: {
    // The separator keeps its space from the items beside it, so a surface
    // never touches it.
    $shy: false,
  },
});

/** A text-aligned slot for the icon of a toolbar item. */
export const toolbarSlot = buttonSlot;

/** The text of a toolbar item, which truncates to one line by default. */
export const toolbarLabel = buttonLabel;
