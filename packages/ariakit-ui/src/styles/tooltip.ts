import { cv } from "clava";
import type { GapValue } from "../utils/styles.ts";
import { popover } from "./popover.ts";
import type { SlotFrameGapStep } from "./slot-frame.ts";
import {
  getSlotFrameGapClass,
  slotFrame,
  slotFrameSlot,
  slotFrameText,
} from "./slot-frame.ts";

/**
 * A compact popover with the optical side padding of a text frame and wrapping
 * text. It inverts the page colors without an edge by default. A layer color
 * such as `brand` keeps its hue and the popover edge. Put icons, badges, and
 * keyboard keys in `TooltipSlot` parts, and the text beside them in a
 * `TooltipText` part.
 */
export const tooltip = cv({
  // The slot frame lays out `TooltipText` and `TooltipSlot` parts in a row,
  // with the optical side padding and gaps of a control.
  extend: [popover, slotFrame],
  class: "ui-tooltip",
  variants: {
    /**
     * Sets the gap between the tooltip text and its slots, like the slot frame
     * `$gap`.
     */
    // The popover reaches the frame `$gap` too. Declaring the slot frame steps
    // here keeps the frame from adding a second gap.
    $gap(value?: SlotFrameGapStep | GapValue) {
      return getSlotFrameGapClass(value);
    },
  },
  defaultVariants: {
    $size: "sm",
    $shadow: "md",
    $rounded: "lg",
    $p: 1,
    $invert(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      // A color tooltip keeps its hue. Inverting would turn it into a pale
      // tint.
      if (variants.$layer === "canvas") return true;
      if (variants.$layer === true) return true;
      return variants.$layer === "transparent";
    },
    $border(defaultValue, variants) {
      if (!variants.$invert) return defaultValue;
      // Keep a border width that an extending style recipe sets.
      if (defaultValue !== true) return defaultValue;
      // An inverted surface already stands out from the page.
      return false;
    },
  },
  refine({ variants, addClass }) {
    // Forced colors paint the surface in the page color, so a tooltip without
    // an edge needs a system border there.
    if (variants.$border !== false) return;
    addClass("forced-colors:ak-frame-border");
  },
});

/**
 * An icon, badge, keyboard key, or short text beside the tooltip text, aligned
 * like a slot of a control.
 */
export const tooltipSlot = slotFrameSlot;

/**
 * The arrow of a tooltip, through `TooltipArrow`. Ariakit places it with
 * insets, so it keeps no margin.
 */
export const tooltipArrow = cv({
  class: [
    // The arrow floats over the tooltip edge, so the rules that find the
    // first and last item of the row skip it by this class.
    "ui-slot-frame-floating",
    // A line-tall slot after the arrow gives the element before it a margin,
    // which would move the arrow off the tooltip edge or the anchor. The slot
    // rule comes later in the CSS, so this needs !important.
    "m-0!",
  ],
});

/**
 * The tooltip text beside its slots. Inline elements, such as `strong`, stay on
 * its lines, and a line-tall slot sits at least as far from it as from the side
 * of the tooltip. Without slots, bare text works too.
 */
export const tooltipText = slotFrameText;
