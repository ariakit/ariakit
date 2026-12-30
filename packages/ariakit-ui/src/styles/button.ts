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
import { segment } from "./segment.ts";
import { selected } from "./selected.ts";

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
     * Sets the button surface. `flat` paints the layer. `segmented` goes inside
     * a group with `$kind="segmented"`, where only the selected button paints.
     */
    $kind: { flat: "" },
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
    $focusOffset(defaultValue, variants) {
      // Segments keep the ring in the padding of their group, which clips it.
      if (variants.$kind === "segmented") return "unset";
      return defaultValue;
    },
    $active: true,
    $weight(defaultValue, variants) {
      // Text defaults to auto, so another value is the default of an extender.
      if (defaultValue !== "auto") return defaultValue;
      // Only data-text labels reserve the heavier width. Changing a segment's
      // weight would shift its neighbors.
      if (variants.$kind === "segmented") return "normal";
      return "adaptive";
    },
    $lightnessOffset(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      // Offsets add to explicit shifts and could darken a lightened button on a
      // light surface.
      if (hasLightnessShift(variants)) return false;
      if (variants.$layer === "transparent") return false;
      return true;
    },
    $balanceRoundEnds(defaultValue, variants) {
      if (variants.$kind !== "segmented") return defaultValue;
      // A segment takes its radius from its group, so it can be a pill without
      // its own $rounded="full".
      return defaultValue ?? true;
    },
  },
  refine({ variants, setVariants, addClass }) {
    // Mirror the $disabled surface fade when DOM state changes after render.
    if (fadesDisabledSurface(variants)) {
      addClass("ui-disabled:ak-layer-fade-80");
    }
    if (!variants.$disabled) {
      // control.$disabled already supplies these classes when set.
      addClass(controlDisabledClass);
      return;
    }
    // Clearing hover and press also removes inline values and keeps separators
    // visible beside a disabled breadcrumb step.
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
      // Start-align growing labels. Center other row labels in the width
      // reserved for both weights.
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
