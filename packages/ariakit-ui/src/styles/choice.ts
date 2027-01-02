import { cv, cx } from "clava";
import { includes } from "../utils/includes.ts";
import type { GapValue } from "../utils/styles.ts";
import { getGapLength, getSpacingValue, isAutoGap } from "../utils/styles.ts";
import {
  button,
  buttonContent,
  buttonDescription,
  buttonLabel,
  buttonSlot,
} from "./button.ts";
import { checkMark } from "./check-mark.ts";
import {
  control,
  controlContent,
  controlDescription,
  controlFieldDescription,
  controlFieldLabel,
  controlLabel,
  controlLabelRow,
  controlSlot,
  fadesDisabledSurface,
} from "./control.ts";
import { focusHighlight, focusWithin } from "./focus.ts";
import { hover } from "./hover.ts";
import { hasLayerBackground } from "./layer.ts";
import type { SlotSize } from "./slot-frame.ts";
import { getGapYClass } from "./slot-frame.ts";

const disabledWithinDescendants = cx(
  "ui-choice-disabled-within-descendants",
  // Keep these as separate classes so GrayText overrides disabled ink in forced
  // colors.
  "[@container_style(--choice-disabled:1)]:[&&_*]:ak-ink-0",
  "forced-colors:[@container_style(--choice-disabled:1)]:[&&_*]:text-[GrayText]",
);

// Scale the box away without freeing its space, in a row or on a corner.
const offHiddenClasses = [
  "ui-choice-off:scale-0",
  // Scaling from the center keeps a floating box on its corner.
  "motion-safe:ui-choice-on:transition-[scale]",
  "motion-safe:ui-choice-on:duration-(--duration-overshoot)",
  "motion-safe:ui-choice-on:ease-overshoot",
  // Keep the compositing layer after growth so the box doesn't snap to the
  // nearest pixel.
  "motion-safe:ui-choice-on:will-change-[scale]",
  // The state changes the colors at once. Hold them until the box has shrunk.
  "motion-safe:ui-choice-off:transition-[scale,background-color,color]",
  "motion-safe:ui-choice-off:duration-150",
  "motion-safe:ui-choice-off:ease-[var(--ease-in-out),step-end,step-end]",
  // The mark starts once the box has mostly grown.
  "motion-safe:ui-choice-on:after:delay-100",
  // Hold the mark until the box shrinks away. Keeping its mask prevents a mixed
  // dash from becoming a check mid-transition.
  "motion-safe:ui-choice-off:after:transition-[clip-path,mask-image,scale]",
  "motion-safe:ui-choice-off:after:transition-discrete",
  "motion-safe:ui-choice-off:after:duration-0",
  "motion-safe:ui-choice-off:after:delay-150",
];

// The items that move can't read the centered box's size. Expose it to the card
// through these classes in choice.css.
const offCenteredSizeClasses = {
  xs: "ui-choice--off-centered-size-xs",
  sm: "ui-choice--off-centered-size-sm",
  md: "ui-choice--off-centered-size-md",
  lg: "ui-choice--off-centered-size-lg",
  xl: "ui-choice--off-centered-size-xl",
  "2xl": "ui-choice--off-centered-size-2xl",
  full: "ui-choice--off-centered-size-full",
} satisfies Record<Exclude<SlotSize, "unset">, string>;

// The box radius wins over the radius that a slot computes for floating slots.
// The switch mark can't set it in the same object, so it replaces this value in
// its computed default.
const choiceBase = cv({
  extend: [controlSlot, hover],
  defaultVariants: {
    $rounded: "sm",
    // Always give the box its own surface, even when a slot would omit the
    // layer.
    $layer: true,
  },
});

/**
 * A checkbox, radio, or switch mark with the geometry of a control slot. State
 * comes from the input or a surrounding choice host; a child replaces the drawn
 * mark.
 */
export const choice = cv({
  extend: [choiceBase, checkMark],
  class: [
    "ui-choice",
    // Let CanvasText override `ink` by keeping it a separate class. Otherwise
    // the mark may inherit a pre-adjustment color that matches the canvas.
    "forced-colors:text-[CanvasText]",
    // A style query avoids a :has() before the child selector, which makes
    // Chrome restyle entire subtrees. Keeping the class preserves Tailwind's
    // order with child utilities.
    "*:[@container_style(--choice-off:1)]:hidden!",
    // Selected layer classes override the control's layer to preserve the brand
    // fill on every surface. The neutral edge adds only enough contrast to
    // reach 3:1.
    "ui-choice-enabled:ui-choice-on:ak-layer-brand",
    // This utility sorts after `layer` and cancels its inline lightening.
    "ui-choice-on:ak-layer-lighten-0",
    // This class overrides the disabled edge alpha so the checked edge matches
    // the faded fill.
    "ui-choice-disabled:ui-choice-on:ak-edge-raw",
    // The chroma cap only applies to the raised box. This class overrides the
    // cap from `layer` to preserve the selected fill.
    "ui-choice-on:ak-layer-max-c-[initial]",
    // This class overrides the control's layer to distinguish disabled marks
    // from empty boxes on light surfaces.
    "ui-choice-disabled:ui-choice-on:ak-layer-15",
    // Use classes to override the alpha values from `ink` and `edge`.
    "ui-choice-disabled:ak-ink-0",
    "ui-choice-disabled:ak-edge-20",
    // GrayText must override `ink` in forced colors. Chromium also needs an
    // explicit border color on native inputs. Other hosts follow text color.
    "ui-choice-disabled:forced-colors:text-[GrayText]",
    // This class overrides the border color from `floatingClass`.
    "ui-choice-disabled:forced-colors:border-[GrayText]",
  ],
  variants: {
    /**
     * The mark drawn inside the box while the choice is on. `check` draws a
     * check mark and, in the mixed state, a dash. `dot` draws a round bullet in
     * the center of the checked fill. `switch` draws a pill track with a thumb
     * that moves to the end side while the choice is on and stops at the center
     * in the mixed state.
     * @default "check"
     */
    $mark: {
      // The check mark style recipe draws the check with the layer's readable
      // text color.
      check: [
        "ui-choice--mark-check",
        // Safari can match ui-choice-off on a checked choice's ::after. Keep
        // this transition as a class so it sorts after the $off rules.
        "motion-safe:ui-choice-on:after:transition-[clip-path]",
        "motion-safe:ui-choice-on:after:duration-150",
        "motion-safe:ui-choice-on:after:ease-linear",
      ],
      dot: [
        "ui-choice--mark-dot",
        // Animate only checking so unchecking is immediate. As with the check
        // mark, Safari needs this class to sort after $off.
        "motion-safe:ui-choice-on:after:transition-[scale]",
        "motion-safe:ui-choice-on:after:duration-150",
        "motion-safe:ui-choice-on:after:ease-in-out",
      ],
      switch: "ui-choice--mark-switch",
    },
    /**
     * What the box shows while the choice is off. `box` shows the empty box,
     * and a floating box looks like a box in the row while off. `hidden` hides
     * the box and keeps its space, so the element around it keeps its size. The
     * box grows when the choice turns on and shrinks when it turns off.
     * `centered` works like `hidden`, and in a choice card it also moves the
     * label or content next to the box into half of that space while the choice
     * is off, so the text sits in the middle of the card. It slides back when
     * the box grows. The box can be at the start or the end of the row. The
     * text is exactly centered when a label or content is next to the box, and
     * the box is square, with a `$rowSpan` of 1, no `$roundEndInset`, and an
     * `$mx` other than `closeGap` or `auto`. Other settings, such as an
     * `$aspect` ratio, move the text near the middle, because the card can't
     * read the width of the box. On a floating box or outside a choice card,
     * `centered` works like `hidden`. A floating card check defaults to
     * `hidden`. A mixed choice counts as on. The switch mark ignores this
     * variant.
     * @default "box"
     */
    $off: {
      box: "",
      hidden: offHiddenClasses,
      centered: offHiddenClasses,
    },
  },
  // Leave $off unset so card checks can distinguish the implicit box from an
  // extender's explicit "box".
  defaultVariants: {
    $mark: "check",
    $roundBox(defaultValue, variants) {
      if (variants.$mark !== "check") return defaultValue;
      return variants.$rounded === "full";
    },
    // A switch needs room for two thumb positions. Preserve custom sizes from
    // extenders.
    $size(defaultValue, variants) {
      if (defaultValue !== "md") return defaultValue;
      if (variants.$mark === "switch") return "lg";
      return defaultValue;
    },
    // Switch tracks need room to grow wider than the box.
    $aspect(defaultValue, variants) {
      if (variants.$mark === "switch") return "auto";
      return defaultValue;
    },
    $rounded(defaultValue, variants) {
      // Radios and card checks set their own radius.
      if (defaultValue !== "sm") return defaultValue;
      if (variants.$mark === "switch") return "full";
      return defaultValue;
    },
    // Preserve the box shape independently of the surrounding card or row.
    $forceRounded: true,
    // The slot fixes the outer size. Match the input's raised surface and 3:1
    // boundary contrast.
    $border: true,
    $borderType: "border",
    $edgeContrast: true,
    $lighten: true,
    $hoverOffset: true,
    $layer(defaultValue) {
      // A border or modifier still needs a layer when an extender defaults to
      // transparent. Preserve explicit colors.
      if (defaultValue === "transparent") return true;
      return defaultValue;
    },
  },
  refine({ variants, setVariants, addClass }) {
    if (variants.$mark === "switch") {
      // The off position of a switch is a state, so the switch always shows.
      if (variants.$off == null) return;
      if (variants.$off === "box") return;
      setVariants({ $off: "box" });
      return;
    }
    const showsBox = variants.$off == null || variants.$off === "box";
    if (showsBox && variants.$floating) {
      // A floating box normally cuts into the parent with a matching border.
      // Give the empty box its own visible edge.
      addClass("ui-choice-off:border-(--ak-edge)");
    }
    if (variants.$off !== "centered") return;
    // A floating box is out of the row, so the text has no space to take.
    if (variants.$floating) return;
    // Without a size, the card can't work out the space of the box.
    if (variants.$size == null) return;
    if (variants.$size === "unset") return;
    addClass([
      "ui-choice--off-centered",
      offCenteredSizeClasses[variants.$size],
    ]);
  },
});

/**
 * A native choice input with field-row hover, keyboard focus, and system
 * rendering in forced-colors mode. It always shows its box, because it is the
 * control that takes focus.
 */
export const choiceInput = cv({
  extend: [choice, focusHighlight],
  class: "ui-choice-input",
  variants: {
    $off: { hidden: null, centered: null },
  },
  defaultVariants: {
    $focus: true,
    $hoverOffset: 3,
  },
  refine({ variants, addClass }) {
    // A system checkbox can't show a switch, so the switch keeps its own marks.
    if (variants.$mark === "switch") return;
    addClass("forced-colors:appearance-auto forced-colors:after:hidden");
  },
});

/**
 * A label row for a native choice input and its description. The input supplies
 * the surface and focus ring. Without a background or a border, the row has no
 * padding unless `$p` is set. The input then starts at the edge, like a list
 * bullet, so it lines up with a group label, hints, and a field error. A border
 * gives the row a transparent layer, so, like a card, it sets its own text and
 * edge colors.
 */
export const choiceField = cv({
  extend: [control],
  class: [
    "group/choice-field ui-choice-field",
    // As a class, this overrides the centering in `ui-control`.
    "justify-start",
    // Group-disabled inputs may not pass $disabled to the row. Read their DOM
    // state and dim descendants, including independently colored descriptions.
    "ui-disabled-within:ak-disabled",
    // Keep both ink and GrayText as classes so forced colors can override the
    // disabled ink.
    "ui-disabled-within:ak-ink-0",
    disabledWithinDescendants,
    // Target nested text in both modes to match the specificity of adaptive
    // text colors on the row or its ancestors.
    "ui-disabled-within:not-forced-colors:ui-text:ak-ink-0",
    "ui-disabled-within:forced-colors:ui-text:text-[GrayText]",
    // Forced colors would otherwise restore normal text color.
    "ui-disabled-within:forced-colors:text-[GrayText]",
  ],
  defaultVariants: {
    // Only borders need a local layer to derive their edge color. Keep it
    // transparent so the input sees the surrounding surface.
    $layer(_defaultValue, variants) {
      if (variants.$border) return "transparent";
      return false;
    },
    // For unpainted rows, remove the default padding to align inputs with the
    // field edge. Preserve other defaults from extenders.
    $p(defaultValue, variants) {
      if (defaultValue !== 2) return defaultValue;
      if (hasLayerBackground(variants)) return defaultValue;
      if (variants.$border) return defaultValue;
      return "none";
    },
  },
  refine({ variants, addClass }) {
    // Fade the row while its input is disabled, as control does for $disabled.
    if (!fadesDisabledSurface(variants)) return;
    addClass("ui-disabled-within:ak-layer-fade-80");
  },
});

/** A flexible wrapper for a choice field's label and description. */
export const choiceFieldContent = controlContent;

/** Choice field label text with optional truncation. */
export const choiceFieldLabel = controlLabel;

/** Secondary choice field text with optional line limits. */
export const choiceFieldDescription = controlDescription;

// The layout that the flat and the row kinds share.
const choiceCardBox = cx(
  "ui-choice-card--box",
  // Allow a direct description to occupy its own row.
  "flex-wrap",
  // This class overrides the centering in `ui-control`, as on field rows.
  "justify-start",
);

const choiceCardSurface = cx(
  // Choice groups give cards more room than simple fields.
  "ui-choice-card--surface",
  // Keep checked and mixed colors and mixes as classes so Tailwind preserves
  // their order and the brand color overrides `segmentClass`.
  "not-ui-disabled-within:ui-checked-within:ak-layer-brand",
  "not-ui-disabled-within:ui-checked-within:ak-layer-mix-20",
  "not-ui-disabled-within:ui-mixed-within:ak-layer-brand",
  "not-ui-disabled-within:ui-mixed-within:ak-layer-mix-20",
  // Keep both zero-lighten classes in order with the other lightening utilities
  // to cancel the inline default.
  "not-ui-disabled-within:ui-checked-within:ak-layer-lighten-0",
  "not-ui-disabled-within:ui-mixed-within:ak-layer-lighten-0",
  // Forced colors remove shadows. Separate border classes sort after caller
  // styles to preserve the extra pixel.
  "not-has-[.ui-choice-card-check]:ui-checked-within:forced-colors:ak-frame-border-[length:calc(var(--border-width,1px)+1px)]",
  "not-has-[.ui-choice-card-check]:ui-mixed-within:forced-colors:ak-frame-border-[length:calc(var(--border-width,1px)+1px)]",
);

const choiceCardSegment = cx(
  "ui-choice-card--segment",
  // Keep both classes in order with child utilities to override the label's
  // default flex-grow from control.
  "*:grow-0",
  "*:text-center",
);

/** A card label whose tint follows a nested input's checked or mixed state. */
export const choiceCard = cv({
  extend: [button, focusWithin],
  class: [
    // Let slots read the nested input's disabled state.
    "group/choice ui-choice-card",
    // Hover keeps the selected offset since clicking a checked radio can't
    // change it.
    "ui-settled:ui-hover:ak-state-(--selected-offset,0)",
    // Group-disabled cards may not receive $disabled. Read the input state and
    // suppress hover and press on the label too.
    "ui-disabled-within:ak-disabled ui-disabled-within:ak-ink-0",
    disabledWithinDescendants,
    // Match adaptive text selectors on the card or its ancestors so nested text
    // gets the disabled color in both modes.
    "ui-disabled-within:not-forced-colors:ui-text:ak-ink-0",
    // GrayText must override `ui-control-disabled` for the label and its edge.
    // The important flag beats more specific hover and selected ink rules.
    "ui-disabled-within:forced-colors:text-[GrayText]!",
    // This class overrides nested text color from `ui-choice-card`.
    "ui-disabled-within:forced-colors:ui-text:text-[GrayText]",
    // Both classes sort after `hover` to reset state and ink when disabled.
    "ui-disabled-within:ui-hover:ak-state-0",
    "ui-disabled-within:ui-hover:ak-ink-0",
  ],
  variants: {
    /**
     * Sets how the card shows. `flat` has an edge and a surface, which takes a
     * tint while the input is checked. `row` has neither, so it suits a list
     * that people tick off, such as tasks. The whole row still shows hover,
     * press, and focus. Only its check shows the state, so put a check in it.
     * `segmented` goes inside a group with `$kind="segmented"`, where only the
     * selected card paints.
     */
    $kind: {
      flat: [choiceCardBox, choiceCardSurface],
      row: choiceCardBox,
      segmented: choiceCardSegment,
    },
    /**
     * Draws a line through the label and fades the content, except the check,
     * while the input is checked. Use it for things that people finish, such as
     * tasks.
     */
    $strike: "ui-choice-card--strike",
    /**
     * Sets the card flow. `vertical` puts the slot and check above full-width
     * content and removes their inline margins. It also rounds nested `$cover`
     * frames for a column.
     */
    $orientation: {
      vertical: [
        "ui-choice-card--orientation-vertical",
        // Keep the reset as a class to override the control's flag on direct
        // children in Tailwind order.
        "*:[--control-inline:0]!",
      ],
    },
    /**
     * Sets the vertical gap between the element's label and description. `auto`
     * and `true` are half the block padding, the gap of a wrapped row. Other
     * values work as in the slot frame `$gapY`.
     * @default "auto"
     */
    $gapY(value?: GapValue) {
      return getGapYClass(value, [
        // Share the smaller wrapped-row gap with the content wrapper.
        "[--gap-y:calc(var(--py)/2)]",
        // This class overrides the row gap from `slotFrame`.
        "gap-y-(--gap-y)",
      ]);
    },
    /** Applies disabled styles while keeping a faint card boundary. */
    $disabled: "ui-choice-card--disabled ak-edge-5",
  },
  defaultVariants: {
    $rounded(defaultValue, variants) {
      if (variants.$kind === "segmented") return defaultValue;
      if (variants.$kind === "row") return "lg";
      return "xl";
    },
    $p(defaultValue, variants) {
      if (variants.$kind === "segmented") return defaultValue;
      if (variants.$kind === "row") return 2;
      return 3;
    },
    $gapY(defaultValue, variants) {
      if (variants.$kind === "segmented") return defaultValue;
      return "auto";
    },
    $border(defaultValue, variants) {
      if (variants.$kind === "row") return defaultValue;
      return defaultValue ?? true;
    },
    $darkEdgeWeight(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      if (variants.$kind === "segmented") return defaultValue;
      if (variants.$kind === "row") return defaultValue;
      if (variants.$edgeRaw) return defaultValue;
      // A caller's edge weight or color applies on every surface.
      if (variants.$edgeWeight != null && variants.$edgeWeight !== "unset") {
        return defaultValue;
      }
      if (variants.$edge != null && variants.$edge !== "unset") {
        return defaultValue;
      }
      return "light";
    },
    $focusOffset(defaultValue, variants) {
      if (variants.$kind === "segmented") return defaultValue;
      // Rows can touch, so their ring stays as close as the one of a button.
      if (variants.$kind === "row") return defaultValue;
      return 2;
    },
    // Lighten cards unconditionally instead of darkening them on light
    // surfaces.
    $lightnessOffset: false,
    $lighten(defaultValue, variants) {
      if (variants.$kind === "row") return defaultValue;
      return defaultValue ?? true;
    },
    // Vertical cards align slots to the frame padding without extra text
    // insets.
    $px(defaultValue, variants) {
      if (defaultValue == null) return;
      if (variants.$orientation === "vertical") return "sm";
      return defaultValue;
    },
  },
  refine({ variants, setVariants, addClass }) {
    // A row has no surface to fade, and the fade would paint one.
    if (variants.$kind === "row") return;
    addClass("ui-disabled-within:ak-layer-fade-80");
    // Fade every disabled card, including the neutral cards that button keeps
    // as the boundary.
    if (!variants.$disabled) return;
    setVariants({ $fade: 80 });
  },
});

/**
 * A card check indicator whose state follows the nested input. A child replaces
 * the drawn mark. A floating check shows only while its card is checked,
 * because its `$off` defaults to `hidden`.
 */
export const choiceCardCheck = cv({
  extend: [choice],
  // Cards without this mark draw a second edge pixel when selected.
  class: "ui-choice-card-check",
  defaultVariants: {
    $size: "lg",
    // The card already supplies hover feedback.
    $hoverOffset: false,
    $rounded: "full",
    $off(defaultValue, variants) {
      // Preserve any value supplied by an extender, including "box".
      if (defaultValue != null) return defaultValue;
      // Hide the floating corner mark when the choice is off.
      if (!variants.$floating) return;
      return "hidden";
    },
  },
});

/** A text-aligned slot for choice card icons and other content. */
export const choiceCardSlot = buttonSlot;

/** A flexible wrapper for a choice card's label and description. */
export const choiceCardContent = buttonContent;

/**
 * A row in a choice card's content for the label and the slots that go with it,
 * such as a badge. The description takes the full width below the row.
 */
export const choiceCardLabelRow = controlLabelRow;

/** A card label that fills the space between its slots. */
export const choiceCardLabel = cv({
  extend: [buttonLabel],
  class: "ui-choice-card-label",
  variants: {
    $grow: "ui-choice-card-label--grow",
  },
  defaultVariants: {
    $grow: true,
  },
});

/** Secondary choice card text that truncates by default. */
export const choiceCardDescription = buttonDescription;

// Share the control group's gap names across choice groups, lists and grids.
const CHOICE_GAP_STEPS = ["xs", "sm", "md", "lg", "xl"] as const;

type ChoiceGapStep = (typeof CHOICE_GAP_STEPS)[number];

// Zero specificity lets caller gap classes win.
const choiceItemsGapSteps = {
  xs: "ui-base:gap-0.5",
  sm: "ui-base:gap-1",
  md: "ui-base:gap-2",
  lg: "ui-base:gap-3",
  xl: "ui-base:gap-4",
} satisfies Record<ChoiceGapStep, string>;

/**
 * Resolves the gap between the items of a choice list or grid, whose `auto` gap
 * has its own class.
 */
function getChoiceItemsGapClass(
  value: ChoiceGapStep | GapValue | undefined,
  autoClass: string,
) {
  if (isAutoGap(value)) return autoClass;
  if (includes(CHOICE_GAP_STEPS, value)) return choiceItemsGapSteps[value];
  const length = getGapLength(value);
  if (length == null) return;
  return {
    class: "ui-base:gap-(--choice-items-gap)",
    style: { "--choice-items-gap": length },
  };
}

/** A responsive grid of choice cards with equal row heights. */
export const choiceCardGrid = cv({
  class: "ui-choice-card-grid",
  variants: {
    /**
     * Sets the narrowest a card may get before the grid drops a column. Numbers
     * scale the spacing token.
     * @default "10rem"
     */
    $minItemSize(value?: string | number) {
      if (value == null) return;
      return {
        style: { "--choice-card-min-w": getSpacingValue(value) },
      };
    },
    /**
     * Sets the gap between the cards. `auto` takes two thirds of the gap of the
     * choice group around the grid, so the group label stays further from the
     * cards than they are from each other. `false` and `0` remove the gap,
     * `unset` leaves it to the CSS, numbers scale the spacing token, and
     * strings pass through. Zero specificity lets caller gap classes win.
     * @default "auto"
     */
    $gap(value?: ChoiceGapStep | GapValue) {
      return getChoiceItemsGapClass(value, "ui-choice-card-grid--gap-auto");
    },
  },
  defaultVariants: {
    $minItemSize: "10rem",
    $gap: "auto",
  },
});

const choiceGroupGapSteps = {
  xs: "ui-choice-group--gap-xs",
  sm: "ui-choice-group--gap-sm",
  md: "ui-choice-group--gap-md",
  lg: "ui-choice-group--gap-lg",
  xl: "ui-choice-group--gap-xl",
} satisfies Record<ChoiceGapStep, string>;

/**
 * A labeled group of choice fields or cards, such as a radio group or a
 * fieldset of checkboxes. It stacks its label, its description, its items, and
 * its error with the group gap. Put the items in a `choiceList` or a
 * `choiceCardGrid`, whose gap spaces only the items. Caller classes can replace
 * the layout, such as to put a label that isn't a legend on the row of the
 * items.
 */
export const choiceGroup = cv({
  class: "group/choice-group ui-choice-group",
  variants: {
    /**
     * Sets the gap between the label, the items, and the texts of the group.
     * Each size gives one spacing step more to a group that holds cards or
     * fields with descriptions, which have more weight. For example, `md` is
     * three spacing steps for simple fields and four for cards. A list or a
     * grid of items with an `auto` gap takes two thirds of it, so the label
     * stays further from the items than they are from each other. `auto` and
     * `true` are `md`. Other values set the gap as it is, without the extra
     * step for cards: `false` and `0` remove it, `unset` leaves it to the CSS,
     * numbers scale the spacing token, and strings pass through.
     * @default "md"
     */
    $gap(value?: ChoiceGapStep | GapValue) {
      if (isAutoGap(value)) {
        value = "md";
      }
      if (includes(CHOICE_GAP_STEPS, value)) return choiceGroupGapSteps[value];
      const length = getGapLength(value);
      if (length == null) return;
      return { style: { "--choice-group-gap": length } };
    },
  },
  defaultVariants: {
    $gap: "md",
  },
});

/**
 * Visible label of a choice group, placed first in the group. It has the same
 * text style as an input label. A `legend` stays above its fieldset's content,
 * also when caller classes change the layout of the group.
 */
export const choiceGroupLabel = cv({
  extend: [controlFieldLabel],
  class: [
    "ui-choice-group-label",
    // Forced colors can restore normal text color on disabled groups. Keep both
    // classes so GrayText overrides the disabled ink.
    "group-ui-disabled/choice-group:ak-ink-0",
    "group-ui-disabled/choice-group:forced-colors:text-[GrayText]",
  ],
});

/**
 * Secondary text of a choice group, such as a hint about all of its items.
 * Right after the label, it sits close under it, never further than the group
 * gap, and the group gap follows it. Elsewhere in the group, the group gap
 * spaces it, like the hint of a field.
 */
export const choiceGroupDescription = cv({
  extend: [controlFieldDescription],
  class: [
    "ui-choice-group-description",
    // Keep both as classes so GrayText wins over disabled ink, as on the label.
    "group-ui-disabled/choice-group:ak-ink-0",
    "group-ui-disabled/choice-group:forced-colors:text-[GrayText]",
  ],
});

/**
 * Stacks the fields or cards of a choice group. It adds no role. Its gap spaces
 * only the items, so the group label keeps the group gap.
 */
export const choiceList = cv({
  class: "ui-choice-list",
  variants: {
    /**
     * Sets the gap between the items. `auto` takes two thirds of the gap of the
     * choice group around the list, so the group label stays further from the
     * items than they are from each other. `false` and `0` remove the gap,
     * `unset` leaves it to the CSS, numbers scale the spacing token, and
     * strings pass through. Zero specificity lets caller gap classes win.
     * @default "auto"
     */
    $gap(value?: ChoiceGapStep | GapValue) {
      return getChoiceItemsGapClass(value, "ui-choice-list--gap-auto");
    },
  },
  defaultVariants: {
    $gap: "auto",
  },
});
