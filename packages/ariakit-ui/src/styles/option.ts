import { cv } from "clava";
import {
  button,
  buttonContent,
  buttonDescription,
  buttonLabel,
  buttonSlot,
} from "./button.ts";

/** A selectable text row with rounded edges and focus highlighting. */
export const option = cv({
  extend: [button],
  class: [
    "justify-start",
    // Keep these as classes so forced colors override caller styles. Disabling
    // backplates requires HighlightText on all descendants. The pointer also
    // focuses hovered options, so !important must beat hover ink, and the color
    // of a label with its own.
    "ui-focus:forced-colors:forced-color-adjust-none",
    "ui-focus:forced-colors:bg-[Highlight]",
    "ui-focus:forced-colors:text-[HighlightText]!",
    "ui-focus:forced-colors:**:text-[HighlightText]!",
    // The text of a badge or an avatar would lose its contrast on its own fill.
    "ui-focus:forced-colors:**:not-[.ui-bar]:bg-transparent",
    // The fill marks focus, so the ring would only add an edge to it. An option
    // with a selected fill keeps the ring, because focus doesn't change its
    // color.
    "not-[.ui-selected-fill]:ui-focus:forced-colors:outline-none",
    // Disabled options can still receive focus. The extra selector beats the
    // disabled color and separate classes preserve priority over caller styles.
    "ui-focus:ui-disabled:forced-colors:text-[HighlightText]!",
    "ui-focus:ui-disabled:forced-colors:**:text-[HighlightText]!",
  ],
  defaultVariants: {
    $rounded: "lg",
    $p: 1.5,
    $lightnessOffset: false,
    $focusHighlight: true,
  },
});

/** Arranges an option's label and description. */
export const optionContent = buttonContent;

/** Secondary text for an option. */
export const optionDescription = buttonDescription;

/** Option label text with optional truncation. */
export const optionLabel = buttonLabel;

/** An option slot for an icon, avatar, badge, or shortcut. */
export const optionSlot = buttonSlot;
