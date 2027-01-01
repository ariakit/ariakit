import type { VariantProps } from "clava";
import { cv, cx } from "clava";
import { includes } from "../utils/includes.ts";
import type { ChromaValues, ColorValues, GapValue } from "../utils/styles.ts";
import {
  CHROMA_VALUES,
  COLOR_VALUES,
  getLightnessStyleClass,
  getScaledStyleClass,
  getSpacingValue,
  isAutoGap,
} from "../utils/styles.ts";
import type { edge } from "./edge.ts";
import { frame, getFrameGapClass } from "./frame.ts";
import {
  DEFAULT_CONTRAST_AMOUNT,
  hasAutoChromaMax,
  hasLayerBackground,
  isLayerColor,
  layer,
} from "./layer.ts";
import { hasLooseItems, segmentGroup } from "./segment.ts";
import type { SlotFrameGapStep } from "./slot-frame.ts";
import {
  getSlotFrameGapClass,
  hasSlotSurface,
  slotFrame,
  slotFrameContent,
  slotFrameSlot,
  slotFrameText,
} from "./slot-frame.ts";
import { text } from "./text.ts";

/**
 * Checks whether a disabled control fades its surface into the parent layer, so
 * that a colored or inverted surface does not look enabled. Neutral fills,
 * including canvas, stay because they can be the control's only boundary.
 */
export function fadesDisabledSurface(variants: VariantProps<typeof layer>) {
  if (variants.$invert) return true;
  if (!isLayerColor(variants.$layer)) return false;
  return variants.$layer !== "canvas";
}

/**
 * Disabled control styles. They follow the DOM disabled state and the
 * `ui-disabled` class that `$disabled` adds, which also stops hover and press
 * styles.
 */
export const controlDisabledClass = cx(
  "ui-control-disabled",
  // Keep GrayText in separate classes so forced colors override caller styles
  // even on descendants with their own colors.
  "ui-disabled:forced-colors:text-[GrayText]!",
  "ui-disabled:forced-colors:**:text-[GrayText]!",
  "ui-disabled:forced-colors:border-[GrayText]!",
);

/** Shared layout, text spacing, and disabled styles for controls. */
export const control = cv({
  extend: [slotFrame],
  class: [
    "ui-control ak-frame-join-item group/control",
    // Keep this reset in order with child classes so stretch padding stops at
    // group items and doesn't reach nested badges or controls.
    "*:[--stretch-px-scale:initial]",
  ],
  variants: {
    /**
     * Shows the element as disabled, as the DOM disabled state does. It doesn't
     * disable the element or set `aria-disabled`.
     */
    $disabled: ["ui-disabled", controlDisabledClass],
  },
  defaultVariants: {
    $rounded: "md",
    $p: 2,
  },
  refine({ variants, setVariants }) {
    // Fade after the lightness push to dim even inverted surfaces at the
    // lightness limit. Extenders mirror this for DOM disabled states.
    if (!variants.$disabled) return;
    if (!fadesDisabledSurface(variants)) return;
    setVariants({ $fade: 80 });
  },
});

/** Fades the edge of painted content inside a disabled control. */
export const disabledContentEdgeClass = cx(
  "group-ui-disabled/control:ak-edge-5",
  "group-ui-disabled-within/choice:ak-edge-5",
  "not-[:is(button,input,a):not(:disabled,[aria-disabled='true'])_*]:group-ui-field-disabled/control:ak-edge-5",
);

/**
 * Returns the classes that fade painted content inside a disabled control, such
 * as a badge or a slot, by the rule of the control's own surface: a colored or
 * inverted surface fades, a neutral fill stays, and images fade.
 */
export function getDisabledContentClass(variants: VariantProps<typeof edge>) {
  // In a disabled input group, leave enabled action buttons alone.
  const classes = [
    // Fade image pixels only; fading the whole element would reduce text
    // contrast. DOM disabled state can change without rerendering the recipe.
    "group-ui-disabled/control:[&_img]:opacity-50",
    "group-ui-disabled-within/choice:[&_img]:opacity-50",
    "group-ui-field-disabled/control:[&_img:not(:is(button,input,a):not(:disabled,[aria-disabled='true'])_*)]:opacity-50",
  ];
  // Without a fill, the content takes the text color of the control.
  if (!hasLayerBackground(variants)) return classes;
  classes.push(
    // A fill can set text color beyond the control's direct children. Input
    // groups already dim descendants outside forced colors.
    "group-ui-disabled/control:ak-ink-0",
    "group-ui-disabled-within/choice:ak-ink-0",
  );
  if (!fadesDisabledSurface(variants)) return classes;
  classes.push(
    // Fade the disabled surface before calculating readable text contrast.
    "group-ui-disabled/control:ak-layer-fade-80",
    "group-ui-disabled-within/choice:ak-layer-fade-80",
    "not-[:is(button,input,a):not(:disabled,[aria-disabled='true'])_*]:group-ui-field-disabled/control:ak-layer-fade-80",
  );
  // An adaptive edge shows only with a higher contrast setting, so it stays
  // hidden in a disabled control too.
  if (variants.$edgeWeight === "adaptive") return classes;
  // An edge can follow the surface color, so it would still look enabled.
  classes.push(disabledContentEdgeClass);
  return classes;
}

/**
 * A slot in a control. Its painted content fades while the control is disabled,
 * like the control's own surface, and the keys in it fade and mute their text.
 */
export const controlSlot = cv({
  extend: [slotFrameSlot],
  class: "ui-control-slot",
  refine({ variants, addClass }) {
    addClass(getDisabledContentClass(variants));
  },
});

/**
 * A flexible wrapper for a control's label and description. It starts its text,
 * also in a control that centers its content, such as a button.
 */
export const controlContent = cv({
  extend: [slotFrameContent],
  class: "ui-control-content group/control-content text-start",
});

/**
 * A row in a control's content for the label and the slots that go with it,
 * such as a badge. The description then takes the full width below the row, and
 * a slot wraps below the label when the row runs out of room.
 */
export const controlLabelRow = cv({
  class: "ui-control-label-row flex-wrap",
});

/**
 * Control label text with optional single-line truncation. Row labels such as
 * navigation and disclosure labels grow by default.
 */
export const controlLabel = cv({
  extend: [slotFrameText],
  class: "ui-control-label group-ui-disabled/control:ak-ink-0",
});

/**
 * Secondary control text with optional truncation or line limits. Its font size
 * defaults to `0.875` of the label, with the line height of smaller text.
 */
export const controlDescription = cv({
  extend: [text],
  class: [
    // Let the active style recipe reduce press depth for controls with
    // descriptions.
    "ui-control-description font-normal",
    "group-ui-disabled/control:ak-ink-0",
  ],
  variants: {
    /** Truncates the description to one line with an ellipsis. */
    $truncate: "truncate",
    /**
     * Limits the description to this number of lines. `false` removes a default
     * limit.
     */
    $lineClamp(value?: number | false) {
      if (!value) return;
      return {
        style: { "--line-clamp": `${value}` },
        class: "line-clamp-(--line-clamp)",
      };
    },
  },
  defaultVariants: {
    // Scale with the label but keep the smaller line height even when a parent
    // sets an absolute line height.
    $size: 0.875,
    $ink: 70,
  },
});

/**
 * A field that stacks a label above a control and the control's error and
 * hints, or puts the label in a start column. The parts only add styles:
 * connect the label with `htmlFor`, and the texts with the control's
 * `aria-describedby`.
 */
export const controlField = cv({
  class: [
    "group/field ui-control-field",
    // Keep this reset in order with child classes so nested fields start their
    // own columns.
    "*:[--field-columns:initial]",
  ],
  variants: {
    /**
     * Stacks the parts, or puts the label in a start column. A horizontal field
     * holds the control and its texts in a `controlFieldContent`. In a
     * `controlFieldGrid`, it shares the label column with the other fields, so
     * the column fits the longest label, and it stacks in a narrow grid. On its
     * own, the label column fits its own label.
     * @default "vertical"
     */
    $orientation: {
      vertical: "flex flex-col",
      horizontal: [
        "ui-control-field--orientation-horizontal",
        // This class sorts with the children's grid utilities so labels and
        // content span full rows in narrow grids.
        "@max-[20rem]/field-grid:*:col-span-full",
      ],
    },
    /**
     * Aligns the label text in its column. Horizontal fields default to `end`,
     * which keeps short labels next to the control. A label above the control,
     * including one in a stacked field grid, aligns to the start.
     */
    $labelAlign: {
      start: "",
      end: "ui-control-field--label-align-end",
    },
  },
  defaultVariants: {
    $orientation: "vertical",
    $labelAlign(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      if (variants.$orientation === "horizontal") return "end";
      return "start";
    },
  },
});

/**
 * Lines up horizontal fields in shared columns, so the label column fits the
 * longest label. Fields stack in a grid narrower than `20rem`. The grid fills
 * the width of its container, because its content can't size it. In a container
 * that fits its content, such as a popover, give the grid a width. Only direct
 * field children share the columns. Other children, such as a heading, take a
 * full row, and fields inside them use their own columns.
 */
export const controlFieldGrid = cv({
  class: "ui-control-field-grid",
});

/**
 * Holds a field's control, error, and hints in the second column of a
 * horizontal field. Optional in a stacked field.
 */
export const controlFieldContent = cv({
  class: "ui-control-field-content flex-col",
});

/**
 * Label text above or beside a field's control. The labels of choice groups
 * extend it, so all labels in a form look the same.
 */
export const controlFieldLabel = cv({
  extend: [text],
  class: [
    "ui-control-field-label",
    // The field reads entry controls even after render. Keep both classes so
    // forced colors can override the disabled ink with GrayText.
    "group-ui-field-disabled/field:ak-ink-0",
    "group-ui-field-disabled/field:forced-colors:text-[GrayText]",
  ],
  variants: {
    /** Truncates the label to one line with an ellipsis. */
    $truncate: "truncate",
  },
});

/** Hint text for a field's control. */
export const controlFieldDescription = cv({
  extend: [text],
  class: [
    "ui-control-field-description ui-base:text-[0.875em]",
    "group-ui-field-disabled/field:ak-ink-0",
  ],
  defaultVariants: {
    $ink: 70,
  },
});

/**
 * Error text for a field's control. While it has text, list its id first in the
 * control's `aria-describedby` and set `aria-invalid` on the control. Put the
 * text in a `controlFieldErrorText` part, which takes the danger color, and put
 * a `controlFieldErrorIcon` part before it to mark the error with an icon.
 * Frame variants, such as `$layer`, `$rounded`, and `$p`, show the error on a
 * panel. A fill or a border pads and rounds the panel by default. While the
 * error is empty, with no child nodes, the panel is visually hidden, but it
 * stays in the accessibility tree, so a live region keeps working. Set
 * `--field-error-icon-size` and `--field-error-icon-gap` on the error or an
 * ancestor to change the icon size and the space after it.
 */
export const controlFieldError = cv({
  extend: [slotFrame],
  class: "ui-control-field-error ui-base:text-[0.875em]",
  variants: {
    /**
     * Sets the gap between the icon and the text. `auto` uses
     * `--field-error-icon-gap`. Without padding, the fallback is the `md` gap
     * of a slot frame without padding at the size of the field text, so the
     * text lines up with the label of a checkbox or radio field. With padding,
     * the fallback is the icon's distance from the top edge, less one step of
     * the gap scale, like the space after the icon of a control, and at least
     * `0.375em`. Padding beyond that of a control widens it by half as much.
     * Other values work as in the slot frame `$gap`.
     */
    $gap(value?: SlotFrameGapStep | GapValue) {
      // The refine picks the gap for the padding.
      if (isAutoGap(value)) return;
      return getSlotFrameGapClass(value);
    },
  },
  defaultVariants: {
    $text: "danger",
    $gap: "auto",
    $p(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      // A fill or a border draws a panel, which needs space around the text.
      if (hasSlotSurface(variants)) return 2;
      return "none";
    },
    $rounded(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      if (!hasSlotSurface(variants)) return defaultValue;
      // Match the corners of the field above.
      return "lg";
    },
  },
  refine({ variants, addClass }) {
    const padded = variants.$p !== "none";
    const autoGap = isAutoGap(variants.$gap);
    // Hide the empty panel with sr-only so an alert waiting for text stays in
    // the accessibility tree.
    if (hasSlotSurface(variants)) {
      addClass("empty:sr-only");
    }
    // Keep the fallback icon size in sync with `controlFieldErrorIcon`. The
    // error or an ancestor can override both. With no margin on the text side,
    // padding beyond md widens the gap only once.
    if (autoGap && padded) {
      addClass(
        "[--gap:var(--field-error-icon-gap,calc(max(0.375em,calc(var(--py)+(1lh-var(--field-error-icon-size,1.125em))/2-var(--gap-step)-var(--slot-excess)))+var(--px-extra)))] gap-(--gap)",
      );
    }
    // Unpadded icons align with labels and hints. Scale the gap back from
    // 0.875em error text to field text size.
    if (autoGap && !padded) {
      addClass(
        "[--gap:var(--field-error-icon-gap,calc(var(--flush-gap)/0.875))] gap-(--gap)",
      );
    }
  },
});

/**
 * An icon before the text of a field error, centered on its first line. Hide it
 * from assistive technology, because the error text tells the same thing.
 */
export const controlFieldErrorIcon = cv({
  extend: [slotFrameSlot],
  class: [
    "ui-control-field-error-icon",
    // Override `slotSizeClasses` with a separate class so the error or an
    // ancestor can supply the icon size.
    "[--size:var(--field-error-icon-size,1.125em)]",
    // Tailwind sorts me-* after the slot's mx-* class. Only the start overlaps
    // the panel padding, leaving the full gap after the icon.
    "me-0",
    // Let this class override `ink` for currentColor in browsers that don't
    // force inline SVG colors. Chromium already forces them.
    "forced-colors:text-[CanvasText]",
  ],
  variants: {
    /**
     * Disables the inherited variant; `--field-error-icon-size` sets the icon
     * size.
     */
    $size: null,
  },
});

/**
 * The text of a field error, after its icon. Wrapped lines start under the
 * first line's text, and links and other inline children stay in its line of
 * text.
 */
export const controlFieldErrorText = cv({
  extend: [text],
  // Fill the row, so an inherited text-align still moves the text.
  class: "ui-control-field-error-text",
});

const separatorEdge = cx(
  "ui-control-separator--edge ak-edge-alpha-[calc((24-var(--width)*6)/100)]",
);

/** A line, slash, or chevron between horizontal controls. */
export const controlSeparator = cv({
  extend: [layer],
  class: [
    "ui-control-separator",
    // This class clears the `layer` background without losing its edge color.
    "bg-transparent",
  ],
  variants: {
    /** Sets the separator shape: a line, slash, or chevron. */
    $kind: {
      pipe: "rounded-full",
      slash: "ui-control-separator--kind-slash",
      chevron: "ui-control-separator--kind-chevron",
    },
    /**
     * Sets the separator height. `lg` fills the row; `full` also covers group
     * padding. Chevrons use `md` for both.
     */
    $size: {
      xs: ["ui-control-separator--size-xs", separatorEdge],
      sm: ["ui-control-separator--size-sm", separatorEdge],
      md: ["ui-control-separator--size-md", separatorEdge],
      lg: "self-stretch",
      full: "ui-control-separator--size-full",
    },
    /**
     * Hides the separator beside hovered, selected, or keyboard-focused
     * controls, whose surfaces would touch it. `auto` hides it only when the
     * gap of the group leaves too little room, so a separator in a wide gap
     * stays. Separators outside a control group have no known gap, so `auto`
     * hides them too. `true` always hides it, and `false` never does. Chevrons
     * and `full` separators default to `false`.
     */
    $shy: {
      auto: "ui-control-separator--shy ui-control-separator--shy-auto",
      true: "ui-control-separator--shy [--separator-shy-opacity:0]",
    },
    /** Sets the separator's visual stroke width in pixels. */
    $width: {
      1: "[--width:1]",
      2: "[--width:2]",
      3: "[--width:3]",
    },
  },
  defaultVariants: {
    // Pin the edge color to the surrounding surface.
    $lightnessOffset: 0,
    $size: "md",
    $width: 1,
    $kind: "pipe",
    $shy(defaultValue, variants) {
      if (variants.$kind === "chevron") return defaultValue;
      if (variants.$size === "full") return defaultValue;
      return defaultValue ?? "auto";
    },
  },
  refine({ variants, setVariants }) {
    if (variants.$kind !== "chevron") return;
    if (variants.$size !== "lg" && variants.$size !== "full") return;
    setVariants({ $size: "md" });
  },
});

/**
 * The offset from a bar's control to the bar's near edge. Bars read the
 * distance from their control to the group's padding edge from `--bar-gap`, and
 * the width of an edge past it that an `edge` bar covers from `--bar-edge`.
 */
export type BarOffset = "halfway" | "edge" | (string & {}) | number;

const barOffsetClasses = {
  halfway: "[--bar-offset:calc((var(--bar-gap)-var(--bar))/2)]",
  edge: "[--bar-offset:calc(var(--bar-gap)+var(--bar-edge,0px)-var(--bar))]",
};

/** Checks whether a bar offset is `halfway` or `edge`. */
export function isNamedBarOffset(
  value: unknown,
): value is keyof typeof barOffsetClasses {
  if (typeof value !== "string") return false;
  return Object.hasOwn(barOffsetClasses, value);
}

/** Resolves a named bar offset into its `--bar-offset` class. */
export function getNamedBarOffsetClass(value: keyof typeof barOffsetClasses) {
  return barOffsetClasses[value];
}

/**
 * Checks whether a spacing or length bar offset is a negative number or starts
 * with a minus sign, which puts the bar over its control. The sign of a calc()
 * or var() value is known only after the browser resolves it.
 */
function isNegativeBarOffset(value: string | number) {
  if (typeof value === "number") return value < 0;
  return value.trimStart().startsWith("-");
}

/**
 * Resolves a named or spacing bar offset into `--bar-offset`. Negative numbers
 * and lengths that start with `-` also mark the bar with `ui-bar--over`.
 */
export function getBarOffset(value?: BarOffset) {
  if (value == null) return;
  if (isNamedBarOffset(value)) return getNamedBarOffsetClass(value);
  const style = { "--bar-offset": getSpacingValue(value) };
  if (!isNegativeBarOffset(value)) return { style };
  return { class: "ui-bar--over", style };
}

/** Shared painting and visibility for bars inside selected controls. */
export const controlBarBase = cv({
  extend: [layer],
  class: [
    "ui-bar ui-control-bar-base",
    // First and last item selectors skip the floating bar.
    "ui-slot-frame-floating",
    // Dark bars on light surfaces look thinner, so give them an extra pixel.
    "ak-outset-light:[--bar-width-auto:3px] ak-outset-dark:[--bar-width-auto:2px]",
    // As a class, this overrides caller styles so forced colors don't replace
    // the fill with Canvas.
    "forced-colors:forced-color-adjust-none",
    // This class overrides the `layer` background with CanvasText.
    "forced-colors:bg-[CanvasText]",
    // Use the surrounding color context unless a negative offset puts the bar
    // over the control. The plugin detects the outset class by name.
    "group-ui-selected/control:[.ak-layer>&:not(.ui-bar--over)]:ak-outset",
  ],
  // Browsers style hidden bars too. Let them inherit colors and apply modifiers
  // only when visible. Limit state rules to custom properties so their
  // specificity can't override the forced-colors fill.
  variants: {
    /**
     * Sets the base background and color context. `true` inherits the parent
     * color; a color sets it directly. `"transparent"` keeps the context
     * without a background until a modifier changes it. `false` disables the
     * layer.
     */
    $layer(value?: "transparent" | ColorValues | (string & {}) | boolean) {
      if (!value) return;
      if (value === true) return "ak-layer";
      // Keep transparency outside the state selector so the forced-colors fill
      // wins.
      if (value === "transparent") return "ak-layer ak-layer-transparent";
      if (includes(COLOR_VALUES, value)) {
        const colorMap = {
          canvas: "ak-layer group-ui-selected/control:ak-layer-canvas",
          brand: "ak-layer group-ui-selected/control:ak-layer-brand",
          secondary: "ak-layer group-ui-selected/control:ak-layer-secondary",
          success: "ak-layer group-ui-selected/control:ak-layer-success",
          warning: "ak-layer group-ui-selected/control:ak-layer-warning",
          danger: "ak-layer group-ui-selected/control:ak-layer-danger",
        } satisfies Record<ColorValues, string>;
        return colorMap[value];
      }
      return {
        class:
          "ak-layer group-ui-selected/control:ak-layer-color-(--layer-color)",
        style: { "--layer-color": value },
      };
    },
    /**
     * Adjusts lightness by a minimum shift (0–20), increased at high contrast
     * to separate the layer from its parent. Use `$lightnessOffset` for a
     * maximum offset.
     */
    $lightnessPush(value?: string | number | boolean) {
      return getLightnessStyleClass({
        value,
        property: "--layer-lightness-push",
        class:
          "group-ui-selected/control:ak-layer-push-(--layer-lightness-push)",
      });
    },
    /**
     * Sets the minimum lightness (0-100) of the background color after all
     * other layer variants have been applied.
     */
    $lightnessMin(value?: string | number | null) {
      return getScaledStyleClass({
        value,
        allowZero: true,
        property: "--layer-lightness-min",
        class: "group-ui-selected/control:ak-layer-min-(--layer-lightness-min)",
      });
    },
    /**
     * Sets the maximum lightness (0-100) of the background color after all
     * other layer variants have been applied.
     */
    $lightnessMax(value?: string | number | null) {
      return getScaledStyleClass({
        value,
        allowZero: true,
        property: "--layer-lightness-max",
        class: "group-ui-selected/control:ak-layer-max-(--layer-lightness-max)",
      });
    },
    /**
     * Caps background chroma (0–40) after other modifiers. `auto` follows
     * lightness so a fully light layer becomes white instead of a saturated
     * color. It's the default on colored layers and on layers that a modifier
     * other than `$fade` changes. `null` removes the cap.
     */
    $chromaMax(value?: ChromaValues | "auto" | (string & {}) | number | null) {
      const mapValues = [...CHROMA_VALUES, "auto"] as const;
      if (includes(mapValues, value)) {
        const valueMap = {
          muted: "group-ui-selected/control:ak-layer-max-c-muted",
          balanced: "group-ui-selected/control:ak-layer-max-c-balanced",
          vivid: "group-ui-selected/control:ak-layer-max-c-vivid",
          neon: "group-ui-selected/control:ak-layer-max-c-neon",
          auto: "group-ui-selected/control:ak-layer-max-c-auto",
        } satisfies Record<(typeof mapValues)[number], string>;
        return valueMap[value];
      }
      return getScaledStyleClass({
        value,
        allowZero: true,
        property: "--layer-chroma-max",
        class: "group-ui-selected/control:ak-layer-max-c-(--layer-chroma-max)",
      });
    },
    /**
     * Increases the contrast between the current layer and its parent. `true`
     * (30) keeps at least a 3:1 contrast ratio, and each further 30 multiplies
     * the ratio by 3. Lower values give a separation without that guarantee.
     */
    $contrast(value?: string | number | boolean) {
      return getScaledStyleClass({
        value,
        defaultValue: DEFAULT_CONTRAST_AMOUNT,
        property: "--layer-contrast",
        class: cx(
          "group-ui-selected/control:ak-layer-contrast",
          "group-ui-selected/control:ak-layer-contrast-(--layer-contrast)",
        ),
      });
    },
    /**
     * Sets the bar thickness. Numbers are pixels; other values are CSS lengths.
     * High contrast adds 20%. Defaults to 2px, or 3px on a light layer.
     */
    $width(value?: number | (string & {})) {
      if (value == null) return;
      const width = typeof value === "number" ? `${value}px` : value;
      return { style: { "--bar-width": width } };
    },
    /**
     * Sets the bar length along its control. `full` spans the control. `auto`
     * is shorter by the control's corner radius, half at each end, so rounder
     * controls get shorter bars.
     */
    $length: {
      full: "[--bar-inset:0px]",
      auto: "ui-control-bar-base--length-auto",
    },
  },
  defaultVariants: {
    $length: "auto",
    // Contrast with the surrounding surface instead of painting a cover.
    $layer: "transparent",
    $contrast: true,
    $invert(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      // A color bar keeps its hue. Inverting would turn it into a pale tint.
      if (variants.$layer == null) return true;
      if (variants.$layer === true) return true;
      return variants.$layer === "transparent";
    },
    // The automatic chroma cap of `layer` would apply in every state, so the
    // bar sets it through `$chromaMax` above instead.
    $chromaMax(defaultValue, variants) {
      if (defaultValue !== undefined) return defaultValue;
      // A later pass reads the "auto" that this default returned before.
      if (!hasAutoChromaMax({ ...variants, $chromaMax: undefined })) {
        return defaultValue;
      }
      return "auto";
    },
  },
});

/**
 * A thin bar that marks a checked, selected, or current control. Render it as
 * the control's last child. Horizontal groups draw it below or above the
 * control; vertical groups draw it at the control's inline end or start.
 */
export const controlBar = cv({
  extend: [controlBarBase],
  class: "ui-control-bar",
  variants: {
    /** Places the bar after or before its control on the group's cross axis. */
    $side: {
      end: "ui-control-bar--side-end",
      start: "ui-control-bar--side-start",
    },
    /**
     * Sets the gap from the control to the bar. `edge` puts the bar on the
     * group's padding edge, and `halfway` centers it between the control and
     * that edge. Numbers scale the spacing token, so `0` puts the bar against
     * the control; other strings are CSS lengths. Defaults to `edge`.
     *
     * A bar outside the control contrasts with the surface around it. A
     * negative number or a length that starts with `-`, such as `-0.5` or
     * `-3px`, puts the bar over the control and makes it contrast with the
     * control instead. Other offsets keep the outside contrast even when they
     * put the bar over the control, which can hide the bar in high contrast
     * mode. This includes named offsets with padding thinner than the bar, and
     * `calc()` or `var()` values that resolve to a negative length. Use a
     * negative number or a length that starts with `-` there.
     */
    $offset: getBarOffset,
  },
  defaultVariants: {
    $side: "end",
    $offset: "edge",
  },
});

// Named gap steps follow the text size of the group, like its controls.
const controlGroupGapSteps = {
  xs: "ui-control-group--gap-xs ak-frame-gap-(--frame-gap)",
  sm: "ui-control-group--gap-sm ak-frame-gap-(--frame-gap)",
  md: "ui-control-group--gap-md ak-frame-gap-(--frame-gap)",
  lg: "ui-control-group--gap-lg ak-frame-gap-(--frame-gap)",
  xl: "ui-control-group--gap-xl ak-frame-gap-(--frame-gap)",
};

type ControlGroupGapStep = keyof typeof controlGroupGapSteps;

function isControlGroupGapStep(value: unknown): value is ControlGroupGapStep {
  if (typeof value !== "string") return false;
  return Object.hasOwn(controlGroupGapSteps, value);
}

/** A control group with shared spacing and optional joined edges. */
export const controlGroup = cv({
  extend: [frame, segmentGroup, text],
  class: [
    "ui-control-group",
    // Forced colors can erase selection. This class overrides caller styles to
    // preserve a visible edge without shrinking wider borders. Use :where() to
    // exclude selected fills without raising specificity. They already use
    // Highlight or a disabled edge, so another border would enlarge them.
    "[&>.ui-control:not(:where(.ui-selected-fill))]:ui-selected:forced-colors:ak-frame-border-[length:max(1px,var(--border-width,1px))]",
  ],
  variants: {
    /**
     * Joins adjacent control edges in a single row or column when the gap
     * resolves to zero, as with `$gap={0}`, or with `auto` in a group that has
     * a surface or an edge, but no padding. Hovered, selected, and
     * keyboard-focused controls own their shared edges. Keyboard focus comes
     * before selection, and selection comes before hover, so a selected control
     * keeps its edges while a neighbor is hovered. A choice card counts as
     * focused while its input has keyboard focus. Later controls win ties.
     * Inner corners are square only when the group padding resolves to zero.
     */
    $joined: "",
    /**
     * Arranges controls in a row, column, wrapping row, or equal-width row.
     * `none` omits layout styles.
     */
    $layout: {
      none: "",
      wrap: "flex flex-wrap",
      stretch: "ui-control-group--layout-stretch",
      horizontal: "flex",
      vertical: "ui-vertical ui-control-group--layout-vertical flex-col",
    },
    /**
     * Sets the gap between controls. `true` and `auto` use the group padding,
     * or one spacing step in a group without a surface, an edge, or padding, so
     * plain controls don't touch. Set `0` there to join controls that have
     * their own borders. The named steps follow the text size of the group;
     * other values work as in the frame `$gap`. The pointer in a gap is on the
     * control after it, and the pointer outside the round corners of a control
     * is on that control, so a click there reaches it.
     */
    $gap(value?: ControlGroupGapStep | GapValue) {
      // Frameless groups would inherit an outer gap for hit areas. Reset at
      // zero specificity so the group's gap classes still win.
      if (value === "unset") return "ui-base:[--ak-frame-gap:0px]";
      if (isControlGroupGapStep(value)) return controlGroupGapSteps[value];
      return getFrameGapClass(value);
    },
  },
  defaultVariants: {
    $rounded: "xl",
    $layout: "horizontal",
    $p: 1,
    $gap: "auto",
    $joined(defaultValue, variants) {
      return (
        defaultValue ??
        (variants.$layout === "horizontal" || variants.$layout === "stretch")
      );
    },
  },
  refine({ variants, addClass, setVariants }) {
    if (hasLooseItems(variants)) {
      setVariants({ $gap: 1 });
    }
    if (!variants.$joined) return;
    if (
      variants.$layout !== "horizontal" &&
      variants.$layout !== "stretch" &&
      variants.$layout !== "vertical"
    ) {
      return;
    }
    // Without a frame gap, ak-frame-join-auto would follow the padding instead.
    if (variants.$gap === "unset") return;
    // The frame gap decides in CSS, so a zero gap in any CSS unit joins.
    // Wrapped rows have no adjacency contract.
    addClass("ak-frame-join ak-frame-join-auto");
    addClass(variants.$layout === "vertical" ? "ak-frame-col" : "ak-frame-row");
    // Ignore separators and hidden controls when finding the first and last
    // controls.
    addClass([
      "[&>.ui-control:nth-child(1_of_.ui-control:not([hidden]))]:ak-frame-start",
      "[&>.ui-control:nth-last-child(1_of_.ui-control:not([hidden]))]:ak-frame-end",
    ]);
  },
});
