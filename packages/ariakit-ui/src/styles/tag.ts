import { cv } from "clava";
import { badge, badgeLabel, badgeSlot } from "./badge.ts";
import { hover } from "./hover.ts";
import { input, inputLabel, inputSlot } from "./input.ts";
import { isLayerColor } from "./layer.ts";
import { hasSlotSurface } from "./slot-frame.ts";

/** Label text above or beside a field with tags. */
export const tagLabel = inputLabel;

/**
 * A field that holds tags and the text input after them. Its content wraps, and
 * a slot before the tags stays beside the first line.
 */
export const tagControl = cv({
  extend: [input],
  class: "ui-tag-control",
});

/**
 * The slot of a tag field that wraps the tags and the text input. All of them
 * share one slot, so the tags are as far from the sides of the field as from
 * its top and from each other.
 */
export const tagControlContent = cv({
  extend: [inputSlot],
  class: "ui-tag-control-content",
  defaultVariants: {
    $kind: "box",
    // Leave half of the padding of the field around the tags, which is also the
    // gap between them.
    $size: "2xl",
  },
});

/**
 * The slot around the tags. It has no box, so the tags wrap in one flow with
 * the text input, but the tags still fill its height, like a badge in a slot.
 */
export const tagList = cv({
  extend: [inputSlot],
  class: "ui-tag-list",
  defaultVariants: {
    $kind: "box",
    $size: "2xl",
    // A slot without a box needs no room next to the input, and the corners of
    // the tags follow the slot around it.
    $mx: "md",
    $frame: false,
    $rounded: "unset",
  },
});

/**
 * A value in a field, as tall as the slot around it. It takes the brand color
 * while it has focus, from the keyboard or a press. With a layer color, it's
 * tinted like a badge until then.
 */
export const tag = cv({
  extend: [badge],
  class: [
    "ui-tag cursor-default",
    // A press selects a tag like the arrow keys, so any focus counts. The color
    // is the one of an option with keyboard focus.
    "ui-focus:ak-layer-brand ui-focus:ak-layer-contrast",
    // The same brand color on every tag, without the lightness step of a neutral
    // one or the blend of a tinted one.
    "ui-focus:ak-layer-0 ui-focus:ak-layer-mix-amount-100",
    "ui-focus:not-forced-colors:outline-none",
    // Forced colors remove the fill.
    "ui-focus:forced-colors:outline-2 ui-focus:forced-colors:outline-[Highlight]",
  ],
  defaultVariants: {
    // Follow the corners of the field.
    $forceRounded: false,
    $rounded: "md",
    // A tag is a control and not only a mark beside a text, so its text is
    // larger than the one of a badge.
    $size: 0.875,
    // The space that the slot leaves around the text. As the padding of the
    // frame, it also makes the corners of an avatar or a mark follow the tag.
    $p: "max(0px, calc((var(--slot-height, 1lh) - 1lh) / 2))",
    $text(defaultValue, variants) {
      if (isLayerColor(variants.$layer)) return defaultValue;
      // A value is what people typed, so without a color its text is as strong
      // as the text beside it, and not quiet like a badge.
      return false;
    },
  },
});

/**
 * The text of a tag, aligned to the height of its capitals. A text that is
 * longer than the field ends with an ellipsis.
 */
export const tagText = cv({
  extend: [badgeLabel],
  defaultVariants: {
    $truncate: true,
  },
});

/**
 * A slot of a tag for an icon, an avatar, or other content. A `box` slot, such
 * as the one of an avatar, is taller than the text.
 */
export const tagSlot = cv({
  extend: [badgeSlot],
  defaultVariants: {
    $size(defaultValue, variants) {
      if (variants.$kind !== "box") return defaultValue;
      if (variants.$floating) return defaultValue;
      // Leave half of the padding of the tag around the box, as the field does
      // around the tag.
      return "2xl";
    },
  },
});

/**
 * The mark that removes a tag with a pointer. The tag itself takes the keys, so
 * the mark is no control of its own. With a fill, such as `$lightnessOffset`,
 * it is a box as large as an avatar in the tag, and its corners follow the tag.
 */
export const tagRemove = cv({
  extend: [tagSlot, hover],
  class: "ui-tag-remove cursor-pointer",
  defaultVariants: {
    $size(_defaultValue, variants) {
      return hasSlotSurface(variants) ? "2xl" : "lg";
    },
    $ink: 60,
    $hoverInk: 100,
  },
  refine({ variants, addClass }) {
    if (!hasSlotSurface(variants)) return;
    // Leave room around the icon, as a slot does by itself for a layer color.
    addClass("[--slot-icon-scale:0.6]");
  },
});

/** The text input of a tag field, after the tags. */
export const tagInput = cv({
  extend: [input],
  class: "ui-tag-input",
});
