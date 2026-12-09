import { cv } from "clava";
import { active } from "./active.ts";
import {
  control,
  controlBar,
  controlContent,
  controlDescription,
  controlDisabledClass,
  controlGroup,
  controlLabel,
  controlSeparator,
  controlSlot,
  fadesDisabledSurface,
} from "./control.ts";
import { focusHighlight } from "./focus.ts";
import { hover } from "./hover.ts";
import { hasLayerBackground, isLayerColor } from "./layer.ts";
import { isSegmentedKind, segment } from "./segment.ts";
import { selected } from "./selected.ts";

interface BevelLightenVariants {
  $kind?: string;
  $layer?: Parameters<typeof isLayerColor>[0];
  $disabled?: boolean;
}

/** Whether a neutral, enabled bevel needs an explicit lightness increase. */
function hasBevelLighten(variants: BevelLightenVariants) {
  if (variants.$kind !== "bevel") return false;
  // Colored bevels already contrast with their surface; lightening can enter
  // the contrast pipeline's ambiguous range and invert the text.
  if (isLayerColor(variants.$layer)) return false;
  // Disabled bevels lose their gradient, so lightening alone can erase their
  // boundary on light surfaces.
  if (variants.$disabled) return false;
  return true;
}

interface LightnessShiftVariants {
  $lighten?: string | number | boolean;
  $darken?: string | number | boolean;
  $lightnessPush?: string | number | boolean;
}

/**
 * Whether `$lighten`, `$darken`, or `$lightnessPush` moves the layer. `0` and
 * `false` add no class.
 */
function hasLightnessShift(variants: LightnessShiftVariants) {
  if (variants.$lighten) return true;
  if (variants.$darken) return true;
  return !!variants.$lightnessPush;
}

/**
 * An interactive control with hover, focus, press, selected, and disabled
 * styles. A flat button is transparent at rest, so only its icon and text show,
 * inset by its padding. Set `$lightnessPush` on a button that stands alone at a
 * content edge, such as an action at the end of a card, so its box shows at
 * rest and lines up with the content around it.
 */
export const button = cv({
  extend: [control, hover, focusHighlight, active, selected, segment],
  class: "ui-button",
  variants: {
    /**
     * Sets the button surface. `bevel` adds a gradient and inner shadow; `flat`
     * paints only the layer. The segmented kinds go inside a group with
     * `$kind="segmented"`, where only the selected button paints.
     */
    $kind: {
      flat: "",
      bevel: "ui-bevel-button",
    },
  },
  defaultVariants: {
    $kind: "flat",
    // Keep the resting surface transparent for the parent; color modifiers can
    // still paint it.
    $layer: "transparent",
    $gapY: "unset",
    $hoverOffset: true,
    $hoverInk: 100,
    $focus: true,
    $active: true,
    $weight(defaultValue, variants) {
      // Text defaults to auto, so another value is the default of an extender.
      if (defaultValue !== "auto") return defaultValue;
      // Segments size to their text, so a heavier thumb would move the segments
      // after it. Only a label with data-text turns heavier, because it keeps
      // that width.
      if (isSegmentedKind(variants.$kind)) return "normal";
      return "adaptive";
    },
    $lightnessOffset(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      // An explicit lightness shift replaces the offset. The offset would add
      // to it, and on light surfaces it would darken a lightened button.
      if (hasLightnessShift(variants)) return false;
      // Neutral bevels use their gradient and explicit lightening. Colored or
      // disabled bevels use the ordinary offset.
      if (variants.$kind === "bevel") return !hasBevelLighten(variants);
      if (variants.$layer === "transparent") return false;
      return true;
    },
    $lighten(defaultValue, variants) {
      if (!hasBevelLighten(variants)) return defaultValue;
      // Lighten neutral bevels so the gradient remains distinct on dark
      // surfaces.
      return defaultValue ?? true;
    },
    $balanceRoundEnds(defaultValue, variants) {
      if (!isSegmentedKind(variants.$kind)) return defaultValue;
      // A segment takes its radius from its group, so it can be a pill without
      // its own $rounded="full".
      return defaultValue ?? true;
    },
  },
  refine({ variants, setVariants, addClass }) {
    // A bevel needs a forced-colors edge even without a layer background.
    if (
      variants.$kind === "bevel" &&
      variants.$border == null &&
      !hasLayerBackground(variants)
    ) {
      addClass("forced-colors:ak-frame-border");
    }
    // Fade the surface like control does for $disabled. DOM disabled state can
    // change without rerendering the recipe.
    if (fadesDisabledSurface(variants)) {
      addClass("ui-disabled:ak-layer-fade-80");
    }
    if (!variants.$disabled) {
      // DOM disabled state can change after render. control.$disabled adds the
      // same classes.
      addClass(controlDisabledClass);
      return;
    }
    // The ui-disabled class already stops hover and press styles. Clearing the
    // variants also drops their inline values and makes a disabled breadcrumb
    // step quiet, so the separators beside it stay while it's hovered.
    setVariants({
      $hoverOffset: false,
      $hoverPush: false,
      $hoverLighten: false,
      $hoverDarken: false,
      $hoverSaturate: false,
      $hoverDesaturate: false,
      $hoverInk: false,
      $active: false,
    });
  },
});

/**
 * A button label that truncates to one line by default.
 *
 * Set `data-text` to the label text to show the label of a selected, checked,
 * or current control in the `adaptive` weight while the control uses a lighter
 * weight, as tabs and segments do. The label keeps the width of that heavier
 * text in advance, so the control keeps its size. Directly in a control, the
 * label centers its text in that width unless `$grow` is set. `$weight`, weight
 * classes, and alignment classes on the label apply in every state. A selected
 * label with `data-text` keeps the `adaptive` weight over `$weight` or a weight
 * class on the control, so a heavier weight goes on the label.
 */
export const buttonLabel = cv({
  extend: [controlLabel],
  class: "ui-button-label",
  variants: {
    /**
     * Fills the free space in its row, so the slots after it sit together at
     * the row end.
     */
    $grow: {
      // A grown label starts its text in the free space of the control. In the
      // control row, other labels keep the text in the middle of the reserved
      // width at both weights.
      false: "ui-button-label--grow-false",
    },
  },
  defaultVariants: {
    $truncate: true,
  },
});

/** A button description that truncates to one line by default. */
export const buttonDescription = cv({
  extend: [controlDescription],
  defaultVariants: {
    $truncate: true,
  },
});

/** A thin bar inside a button that marks it while checked or current. */
export const buttonBar = controlBar;

/** A button group with shared spacing and optional joined edges. */
export const buttonGroup = controlGroup;

/** A line, slash, or chevron between buttons. */
export const buttonSeparator = controlSeparator;

/** A text-aligned slot for a button icon, avatar, badge, or shortcut. */
export const buttonSlot = controlSlot;

/** A flexible wrapper for a button's label and description. */
export const buttonContent = controlContent;
