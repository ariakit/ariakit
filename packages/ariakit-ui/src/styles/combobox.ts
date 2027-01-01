import { cv } from "clava";
import { button, buttonSlot } from "./button.ts";
import {
  control,
  controlField,
  controlFieldContent,
  controlFieldDescription,
  controlFieldError,
  controlFieldErrorIcon,
  controlFieldErrorText,
  controlFieldLabel,
} from "./control.ts";
import { frameBase } from "./frame.ts";
import {
  getInputEdgeRaw,
  input,
  inputInvalidEdge,
  inputPlaceholder,
} from "./input.ts";
import {
  option,
  optionContent,
  optionDescription,
  optionLabel,
  optionSlot,
} from "./option.ts";
import { popover, popoverDisclosure } from "./popover.ts";
import { scroller } from "./scroller.ts";
import { hasSelectedSurface, paintsSurface } from "./selected.ts";
import { textFrame } from "./text-frame.ts";
import { text } from "./text.ts";

/** A combobox input that does not shrink in a flex layout. */
export const comboboxInput = cv({
  extend: [input],
  class: "ui-combobox-input shrink-0",
});

/**
 * A field that lays out a combobox label, its control, and the control's texts.
 */
export const comboboxField = controlField;

/**
 * Holds a combobox and its texts in the second column of a horizontal field.
 */
export const comboboxFieldContent = controlFieldContent;

/** Combobox label text with optional truncation. */
export const comboboxLabel = controlFieldLabel;

/** Hint text for a combobox or select. */
export const comboboxDescription = controlFieldDescription;

/**
 * Error text for a combobox or select. Put the text in a `comboboxErrorText`
 * part, and put a `comboboxErrorIcon` part before it to mark the error with an
 * icon. Frame variants show the error on a panel.
 */
export const comboboxError = controlFieldError;

/**
 * An icon before the text of a combobox or select error, centered on its first
 * line. Put it first in the error, and hide it from assistive technology.
 */
export const comboboxErrorIcon = controlFieldErrorIcon;

/**
 * The text of a combobox or select error. It takes the danger color, also on a
 * colored panel.
 */
export const comboboxErrorText = controlFieldErrorText;

/**
 * A scrollable combobox popup constrained to its available space. Its minimum
 * width has room for its padding next to the field or the button that opens it,
 * so set `shift="content"` on the Ariakit popup that takes these styles. The
 * `ComboboxPopover` style component does that.
 */
export const comboboxPopover = cv({
  extend: [popover, scroller],
  class: "ui-combobox-popover",
  defaultVariants: {
    // The options keep their lg radius: the popup adds its padding and border
    // to it.
    $rounded: "lg",
    $innerRounded: true,
    $p: 1,
  },
});

/** A scrollable list of combobox options. */
export const comboboxList = cv({
  extend: [scroller],
  class: "ui-combobox-list",
});

/** A group of combobox options that covers the parent frame. */
export const comboboxGroup = cv({
  extend: [frameBase],
  defaultVariants: {
    $cover: true,
  },
});

/** A compact, muted label for a group of combobox options. */
export const comboboxGroupLabel = cv({
  extend: [textFrame, text],
  class: "cursor-default font-medium",
  defaultVariants: {
    $p: 2,
    // The text is smaller than the one of the options, so it needs more side
    // padding to start at the same edge.
    $px: "lg",
    $size: "sm",
    $ink: 50,
  },
});

/** A combobox option with focus and forced-colors highlights. */
export const comboboxItem = cv({
  extend: [option],
  class: [
    "ui-combobox-item",
    // Keep these as classes so forced colors override caller styles. Disabling
    // backplates requires HighlightText on all descendants. The pointer also
    // focuses hovered options, so !important must beat hover ink.
    "ui-focus:forced-colors:forced-color-adjust-none",
    "ui-focus:forced-colors:bg-[Highlight]",
    "ui-focus:forced-colors:text-[HighlightText]!",
    "ui-focus:forced-colors:**:text-[HighlightText]",
    // Disabled options can still receive focus. The extra selector beats the
    // disabled color and separate classes preserve priority over caller styles.
    "ui-focus:ui-disabled:forced-colors:text-[HighlightText]!",
    "ui-focus:ui-disabled:forced-colors:**:text-[HighlightText]!",
  ],
  variants: {
    /**
     * Paints the highlighted appearance for static content, as when the item
     * has focus. It doesn't move focus to the item.
     */
    $highlighted: "ui-focused",
  },
  defaultVariants: {
    $hoverOffset: false,
  },
});

/** An empty-state message on the combobox popup's surface. */
export const comboboxEmpty = cv({
  extend: [control],
  class: "justify-start",
  defaultVariants: {
    $layer: "transparent",
  },
});

/** A flexible wrapper for a combobox item's label and description. */
export const comboboxItemContent = optionContent;
/** Secondary combobox item text that truncates by default. */
export const comboboxItemDescription = optionDescription;
/** Combobox item label text that truncates by default. */
export const comboboxItemLabel = optionLabel;
/** A text-aligned slot for combobox item icons and other content. */
export const comboboxItemSlot = optionSlot;

/**
 * Checks whether a select uses input styling. Neutral selects with
 * `$kind="field"` do. Transparent and colored ones keep button styling.
 */
function isSelectField(variants: { $kind?: unknown; $layer?: unknown }) {
  if (variants.$kind !== "field") return false;
  return variants.$layer === true;
}

/**
 * A select trigger that looks like a button by default. Set `$kind="field"` on
 * a select in a form, such as one in a `comboboxField`, so it looks like an
 * input, with its edge and its invalid and disabled styles. A select with a
 * color or `"transparent"` in `$layer` keeps the button look.
 */
export const comboboxSelect = cv({
  extend: [popoverDisclosure],
  variants: {
    /**
     * Sets the select surface. `flat`, the default, looks like a button.
     * `field` looks like an input, for a select in a form. With a color or
     * `"transparent"` in `$layer`, a `field` select keeps the look of a button.
     */
    $kind: {
      field: "",
    },
  },
  // Replace only the primitives' computed defaults.
  defaultVariants: {
    $layer(defaultValue, variants) {
      if (variants.$kind !== "field") return defaultValue;
      if (defaultValue !== "transparent") return defaultValue;
      return true;
    },
    $lightnessOffset(defaultValue, variants) {
      if (!isSelectField(variants)) return defaultValue;
      if (defaultValue !== true) return defaultValue;
      // Input surfaces use $lighten; disabled fields return to the surrounding
      // surface.
      if (variants.$disabled) return 0;
      return false;
    },
    $lighten(defaultValue, variants) {
      if (!isSelectField(variants)) return defaultValue;
      if (variants.$disabled) return defaultValue;
      return defaultValue ?? true;
    },
    $chromaMax(defaultValue, variants) {
      if (!isSelectField(variants)) return defaultValue;
      if (!variants.$disabled) return defaultValue;
      // Like a disabled input, match the surrounding surface without a cap.
      return defaultValue ?? null;
    },
    $border(defaultValue, variants) {
      if (!isSelectField(variants)) return defaultValue;
      return defaultValue ?? true;
    },
    $borderType(defaultValue, variants) {
      if (!isSelectField(variants)) return defaultValue;
      if (!variants.$border) return defaultValue;
      // Keep field geometry consistent across light and dark surfaces.
      if (defaultValue != null && defaultValue !== "auto") return defaultValue;
      return "border";
    },
    $edgeWeight(defaultValue, variants) {
      if (!isSelectField(variants)) return defaultValue;
      if (!variants.$border) return defaultValue;
      if (defaultValue != null) return defaultValue;
      // Disabled fields keep a faint edge.
      if (variants.$disabled) return 10;
      return defaultValue;
    },
    $edgeContrast(defaultValue, variants) {
      if (!isSelectField(variants)) return defaultValue;
      if (!variants.$border) return defaultValue;
      // Match the input's 3:1 boundary contrast.
      return defaultValue ?? true;
    },
    $edgeRaw(defaultValue, variants) {
      if (!isSelectField(variants)) return defaultValue;
      return getInputEdgeRaw(defaultValue, variants);
    },
    $rounded(defaultValue, variants) {
      if (!isSelectField(variants)) return defaultValue;
      if (defaultValue !== "md") return defaultValue;
      return "lg";
    },
  },
  refine({ variants, addClass }) {
    // An open select keeps its hover surface while the pointer is on an option.
    // A selected offset would also paint a closed select with `aria-current`.
    if (!hasSelectedSurface(variants) && paintsSurface(variants.$hoverOffset)) {
      addClass([
        "ui-popover-disclosure--surface",
        "aria-expanded:ak-state-(--hover-offset)",
      ]);
    }
    if (!isSelectField(variants)) return;
    if (!variants.$border) return;
    addClass(inputInvalidEdge);
    if (variants.$borderType !== "border") return;
    // Preserve the field boundary when button disabled styles clear its border.
    addClass("[--disabled-border:var(--ak-edge)]");
  },
});

/**
 * An invisible copy of a select in its popup, with the longest text that the
 * select can show. It has no height, and it keeps the popup at least as wide as
 * the select with that text.
 */
export const comboboxSelectSizer = cv({
  extend: [button],
  class: "ui-combobox-select-sizer",
});

/**
 * The text of a select. It fills the free space, so the arrow after it is at
 * the end. Leave it empty for a select that shows only its arrow.
 */
export const comboboxSelectValue = cv({
  extend: [optionLabel],
  class: "ui-combobox-select-value",
});

/** A select arrow aligned at the end of the control. */
export const comboboxSelectArrow = cv({
  extend: [buttonSlot],
  class: "ui-combobox-select-arrow",
});

/** Select label text with optional truncation. */
export const comboboxSelectLabel = controlFieldLabel;

/** Placeholder-colored text for an empty select trigger. */
export const comboboxSelectPlaceholder = inputPlaceholder;

/** A selection mark that keeps its space when empty. */
export const comboboxItemCheck = cv({
  extend: [optionSlot],
  class: "ui-combobox-item-check",
});
