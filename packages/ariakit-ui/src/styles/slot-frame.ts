import type { ClassValue, VariantProps } from "clava";
import { cv } from "clava";
import type { GapValue } from "../utils/styles.ts";
import { getGapLength, isAutoGap } from "../utils/styles.ts";
import type { FrameRoundedValue } from "./frame.ts";
import { frame, getFrameRoundedClass } from "./frame.ts";
import {
  getStructuralLayer,
  hasLayerBackground,
  isLayerColor,
} from "./layer.ts";
import { textFrame } from "./text-frame.ts";
import { text } from "./text.ts";

// Keep step gaps as classes so `choiceCard` can override them.
const slotFrameGapSteps = {
  // With padding, sm follows block padding and larger steps follow md side
  // padding. Without it, only the gap separates slots and text.
  sm: "ui-slot-frame--gap-sm gap-(--gap)",
  // Keep content apart in rows with little side padding.
  md: "ui-slot-frame--gap-md gap-(--gap)",
  lg: "ui-slot-frame--gap-lg gap-(--gap)",
  xl: "ui-slot-frame--gap-xl gap-(--gap)",
};

export type SlotFrameGapStep = keyof typeof slotFrameGapSteps;

function isSlotFrameGapStep(value: unknown): value is SlotFrameGapStep {
  if (typeof value !== "string") return false;
  return Object.hasOwn(slotFrameGapSteps, value);
}

/**
 * Resolves the gap of a slot frame. `auto` and `true` are the `md` step. A
 * length sets the gap as it is: text next to text and a slot next to text both
 * keep that gap, without the least room of the steps. Style recipes that
 * declare `$gap` again must call this for values they do not handle.
 */
export function getSlotFrameGapClass(value?: SlotFrameGapStep | GapValue) {
  if (isAutoGap(value)) {
    value = "md";
  }
  if (isSlotFrameGapStep(value)) return slotFrameGapSteps[value];
  const length = getGapLength(value);
  if (length == null) return;
  // Same gap class as the steps, so the gap keeps their order with
  // `choiceCard`.
  return {
    class: "ui-slot-frame--gap-length gap-(--gap)",
    style: { "--gap": length },
  };
}

/**
 * Resolves the gap between a label and its description, which the element
 * publishes as `--gap-y`. `auto` and `true` use `autoClass`, the gap that the
 * style recipe works out, and `unset` leaves it to `$gap`. Other values work as
 * in `$gap`. `lengthClass` applies a length; a style recipe whose parts read
 * `--gap-y` themselves can pass an empty string. Style recipes that declare
 * `$gapY` again must call this.
 */
export function getGapYClass(
  value: GapValue | undefined,
  autoClass: ClassValue,
  lengthClass = "gap-y-(--gap-y)",
) {
  if (isAutoGap(value)) return autoClass;
  const length = getGapLength(value);
  if (length == null) return;
  return { class: lengthClass, style: { "--gap-y": length } };
}

/**
 * A text frame that lays out slots and text in a row. Its gaps and the margins
 * of the slots inside follow its padding and font size. With `$p="none"`, a
 * slot at an edge starts at that edge, like a list bullet, so it lines up with
 * the text around the frame. It has no interactive state, so controls extend
 * it, and so can static elements, such as field errors.
 */
export const slotFrame = cv({
  extend: [textFrame, text],
  class: [
    "ui-slot-frame",
    // Use a class to sort with child utilities and reset stacked spacing for
    // nested controls without changing the current alignment.
    "*:[--control-inline:initial]",
  ],
  variants: {
    /**
     * Sets the gap between the element's content and its siblings. It grows
     * with the padding. Beyond the padding that controls have by default, it
     * grows by half as much as the padding, so an icon stays with its label in
     * a large element. Side padding beyond `md` counts too for the room between
     * a slot that moves into the side padding and the text next to it. That
     * room is also at least 0.8 of the room that text has at an end of the
     * element, including the room of a round end with `$balanceRoundEnds`, less
     * `0.15em` for the blank space at the sides of icons and glyphs, so it
     * stays in proportion in compact elements, such as badges. This least room
     * leaves out the same half of a larger padding, and each step moves it by
     * `0.15em`. Text next to text, including text slots, keeps the room that it
     * has with the `md` side padding. Text slots read this variant, so set the
     * gap with it, not with a gap class. With `$p="none"`, `md` is `0.4375em`,
     * the other steps are `0.15em` apart, and slots have no least room. `auto`
     * and `true` are `md`. Other values work as in the frame `$gap`, and a
     * length is the gap next to slots and text alike.
     * @default "md"
     */
    $gap(value?: SlotFrameGapStep | GapValue) {
      return getSlotFrameGapClass(value);
    },
    /**
     * Sets the vertical gap between the element's label and description. `auto`
     * and `true` are a quarter of the gap next to text, but this gap grows with
     * the whole padding, and `unset` leaves it to `$gap`. Other values work as
     * in `$gap`.
     * @default "auto"
     */
    $gapY(value?: GapValue) {
      return getGapYClass(value, [
        "ui-slot-frame--gap-y-auto",
        // This class overrides the row gap from `controlFieldError`.
        "gap-y-(--gap-y)",
      ]);
    },
    /**
     * Balances the space at round ends. Text next to a round end looks closer
     * than its side padding, because the curve cuts the corners, so it moves in
     * by the area that the corners cut, spread over the height. Slots and the
     * side padding stay the same, unless a slot sets `$roundEndInset`. Small
     * corners get a little room, and a pill gets the most. A frame taller than
     * one line counts as rounder than it is. It's on by default with
     * `$rounded="full"`, and in badges and segmented items.
     */
    $balanceRoundEnds: "ui-slot-frame--balance-round-ends",
  },
  defaultVariants: {
    $gap: "md",
    $gapY: "auto",
    $balanceRoundEnds(defaultValue, variants) {
      if (variants.$rounded === "full") return defaultValue ?? true;
      return defaultValue;
    },
  },
  refine({ variants, addClass }) {
    if (variants.$p === "none") {
      // Align flush slots with the row edges like bullets. Share their base gap
      // with field errors to match the field above.
      addClass("ui-slot-frame--flush [--flush-gap:0.4375em]");
    }
    // Forced colors remove the fill, which may be the only boundary.
    if (variants.$border != null) return;
    if (!hasLayerBackground(variants)) return;
    addClass("forced-colors:ak-frame-border");
  },
});

const slotSizeClasses = {
  unset: "",
  xs: "[--size:1ex]",
  sm: "[--size:1cap]",
  md: "[--size:1em]",
  lg: "[--size:0.875lh]",
  xl: "[--size:1lh]",
  "2xl": "[--size:calc(1lh+var(--py)/var(--row-span))]",
  full: "[--size:calc(1lh+var(--py)*2/var(--row-span))]",
};

export type SlotSize = keyof typeof slotSizeClasses;

/** Checks whether a value is a named slot size. */
export function isSlotSize(value: unknown): value is SlotSize {
  if (typeof value !== "string") return false;
  return Object.hasOwn(slotSizeClasses, value);
}

/**
 * Resolves a named slot size so extenders can preserve named values when
 * replacing `$size`.
 */
export function getSlotSizeClass(value: unknown) {
  if (!isSlotSize(value)) return;
  return slotSizeClasses[value];
}

// Shares of the slot size, which a plain icon fills: 1.5, 3, 4.5, and 6 units
// of a 24-unit icon grid.
const roundEndInsetSteps = { xs: 1 / 16, sm: 1 / 8, md: 3 / 16, lg: 1 / 4 };

export type SlotRoundEndInset = "none" | keyof typeof roundEndInsetSteps;

/** Whether a fill or a border draws a box around the content. */
export function hasSlotSurface(variants: VariantProps<typeof frame>) {
  if (hasLayerBackground(variants)) return true;
  return Boolean(variants.$border);
}

/** Whether a slot draws a border, a divider, or a border type of its own. */
function drawsBorder(variants: VariantProps<typeof frame>) {
  if (variants.$border) return true;
  if (variants.$divide) return true;
  if (variants.$borderType == null) return false;
  return variants.$borderType !== "unset";
}

const floatingClass = [
  // First and last item selectors skip floating slots.
  "ui-slot-frame-floating",
  "m-0! absolute border",
  "in-[.ui-control,.ui-badge]:[--bg-parent:var(--ak-layer-parent)] border-(--bg-parent)",
  // A floating slot hangs over the surface around its parent, so its border
  // takes that color and reads as a cut-out.
  "[.ak-layer>&]:ak-outset",
  // What fills the slot sits inside this border, so a round count stays
  // round. The selector wins over the base --slot-height.
  "[&.ui-slot-frame-slot]:[--slot-height:calc(var(--size)*var(--row-span)-2px)]",
];

// Translate by half the slot size so a long badge keeps its round end on the
// corner and grows inward. Reverse the physical translations in RTL to follow
// the logical insets.
const floatingCornerClasses = {
  "top-start": [
    "top-0 inset-s-0 -translate-y-1/2",
    "-translate-x-[calc(var(--size)/2)] rtl:translate-x-[calc(var(--size)/2)]",
  ],
  "top-end": [
    "top-0 inset-e-0 -translate-y-1/2",
    "translate-x-[calc(var(--size)/2)] rtl:-translate-x-[calc(var(--size)/2)]",
  ],
  "bottom-start": [
    "bottom-0 inset-s-0 translate-y-1/2",
    "-translate-x-[calc(var(--size)/2)] rtl:translate-x-[calc(var(--size)/2)]",
  ],
  "bottom-end": [
    "bottom-0 inset-e-0 translate-y-1/2",
    "translate-x-[calc(var(--size)/2)] rtl:-translate-x-[calc(var(--size)/2)]",
  ],
};

/**
 * A text-aligned slot in a slot frame for an icon, avatar, badge, thumbnail,
 * keyboard key, or short text. Its margins follow the padding of the frame.
 * Controls extend it, and so can static rows, such as tooltips. An avatar or a
 * badge goes inside a `box` slot. A slot has no layer unless a variant paints
 * it or draws its border, so its content takes the text color of the element
 * around it. An extender that adds a state to the slot, such as a hover
 * surface, returns `"transparent"` from a computed `$layer` default.
 */
export const slotFrameSlot = cv({
  extend: [frame],
  class: [
    "ui-slot-frame-slot",
    // Fall back to zero outside text frames without --px or --py. Keep the
    // margin as a class so `ui-combobox-select-arrow` can override it.
    "mx-(--mx-inline,var(--mx,0px))",
  ],
  variants: {
    /** Sets the slot size. */
    $size: slotSizeClasses,
    /**
     * Sets horizontal spacing around the slot. Named values adjust sibling
     * elements, so wrap adjacent text in a label. `closeGap` reduces the gap,
     * also below the least room that `$gap` keeps next to text; `auto` places
     * the margin on a container-sized slot. Vertical cards remove these
     * margins.
     */
    $mx: {
      // Preserve the next sibling's correction for adjacent text slots. Its
      // value is zero on other siblings.
      unset: "",
      // Include icon overflow and round-end space. Tailwind sorts me-* after
      // mx-*. This class also overrides the `controlFieldErrorIcon` margin.
      auto: "me-[calc(var(--mx)+var(--text-room-end)+var(--round-end-room-end)+max(0px,(var(--size,1lh)-1lh)/2)*var(--slot-pull,1)*var(--control-inline,1))]",
      // All sibling margins below stay as classes to preserve Tailwind's order
      // with siblings' own utilities.
      closeGap:
        "[&+*]:ms-[calc(var(--text-cut-start,0px)+var(--spacing)*-1*var(--control-inline,1))] [*:has(+&)]:me-[calc(var(--spacing)*-1*var(--control-inline,1))]",
      xs: [
        "ui-slot-frame-slot--mx-xs",
        // Scope --gap-step to slot frames. Elsewhere it could reset a
        // standalone switch label's margin or use a sibling frame's gap.
        "[:where(.ui-slot-frame)_&+*]:ms-[calc(var(--text-cut-start,0px)+var(--gap-step)*-1*var(--control-inline,1))] [:where(.ui-slot-frame)_*:has(+&)]:me-[calc(var(--gap-step)*-1*var(--control-inline,1))]",
      ],
      sm: [
        "ui-slot-frame-slot--mx-sm",
        "[:where(.ui-slot-frame)_&+*]:ms-[calc(var(--text-cut-start,0px)+var(--gap-step)*-1*var(--control-inline,1))] [:where(.ui-slot-frame)_*:has(+&)]:me-[calc(var(--gap-step)*-1*var(--control-inline,1))]",
      ],
      md: "",
      lg: "",
      xl: [
        "ui-slot-frame-slot--mx-xl",
        "[:where(.ui-slot-frame)_&+*]:ms-[calc(var(--text-cut-start,0px)+var(--gap-step)*var(--control-inline,1))] [:where(.ui-slot-frame)_*:has(+&)]:me-[calc(var(--gap-step)*var(--control-inline,1))]",
      ],
      "2xl": [
        "ui-slot-frame-slot--mx-2xl",
        "[&+*]:ms-[calc(var(--text-cut-start,0px)+var(--py)*var(--control-inline,1))] [*:has(+&)]:me-[calc(var(--py)*var(--control-inline,1))]",
      ],
      full: [
        "ui-slot-frame-slot--mx-full",
        "[&+*]:ms-[calc(var(--text-cut-start,0px)+1cap*var(--control-inline,1))] [*:has(+&)]:me-[calc(1cap*var(--control-inline,1))]",
      ],
    },
    /**
     * Sets the radius from a named step, CSS length, or expression. `auto`
     * stays concentric with the parent frame; `full` keeps a pill shape.
     * `$forceRounded` prevents adjustment of named steps.
     */
    $rounded(value?: FrameRoundedValue | "auto" | (string & {})) {
      if (value === "auto") return "ak-frame-m-(--my)";
      // Restore the pill radius after the frame's concentric adjustment.
      if (value === "full") return "ak-frame-full rounded-full";
      return getFrameRoundedClass(value);
    },
    /**
     * Sets the slot content type. `box` is one line tall and takes the width of
     * what fills it, such as a `Badge`, an `Avatar`, a flat `Kbd`, a keycap, or
     * a select. It sits as far from the side as from the top. `thumbnail` is a
     * bordered box, 4:3 by default, that an image or another picture fills.
     * `text`, such as a count or a duration, is one line tall and keeps the
     * side padding of the row text, while other slots move into it. Put plain
     * `Kbd` keys in a `text` slot. A chord can be one `Kbd` or one per key.
     */
    $kind: {
      icon: "",
      box: "",
      thumbnail: [
        "ui-slot-frame-slot--kind-thumbnail",
        // Separate classes preserve order with the image's sizing utilities.
        "*:size-full *:object-cover",
      ],
      // Fit short text to its contents while keeping the row's side padding.
      text: [
        "ui-slot-frame-slot--kind-text",
        // Keep the reset as a class to sort with child utilities and let nested
        // slots move again.
        "*:[--slot-pull:initial]",
      ],
    },
    /**
     * Sets the aspect ratio of the slot box. `square` makes it as wide as it is
     * tall, `auto` lets what fills it set the width, and a ratio, such as
     * `"16/9"` or `1.5`, sets another shape. An icon is square, and a thumbnail
     * is 4:3. Other kinds take the width of what fills them.
     */
    $aspect(value?: "auto" | "square" | (string & {}) | number) {
      if (value == null) return;
      if (value === "auto") return;
      if (value === "square") return "aspect-square";
      // Ignore unknown words; accept numbers, ratios, and expressions.
      if (!/[(\d]/.test(`${value}`)) return;
      return {
        class: "ui-slot-frame-slot--aspect",
        style: { "--slot-aspect": `${value}` },
      };
    },
    /**
     * Stacks the children, which are icons that take turns, such as a copy icon
     * and a check. Set `data-show` on the icon that applies now. An icon
     * without it, or with `false`, doesn't show, and screen readers skip it. A
     * change animates both icons, unless the person prefers reduced motion. The
     * `$stack` variant of the label does the same for the text beside it.
     */
    $stack: "ui-slot-frame-slot--stack",
    /**
     * Moves the slot away from a round end of the frame, for an icon whose ink
     * reaches further into the corners of its box than a circle does. The slot
     * box is concentric with a round end, so a round icon is as far from the
     * curve all around, but the corners of other shapes come closer. Each step
     * is a share of the slot size, which a plain icon fills: `xs` (1/16) for a
     * star, `sm` (1/8) for a square or an envelope, `md` (3/16) for a warning
     * triangle or a calendar, and `lg` (1/4) for a file or a lock. A number
     * sets another share. In a painted slot, such as a square checkbox, the
     * surface meets the curve, so choose the step for the shape of the surface.
     * The frame grows by the same amount, so the gap to the text stays the
     * same. The room shrinks with the radius of the end. It applies only in a
     * frame with `$balanceRoundEnds`, and only to a slot at an end of the row
     * that isn't the only item. Bare text isn't an item, so put the text next
     * to the slot in a label. When a container size hides the labels and leaves
     * the slot as the only item, the slot goes back to its concentric place.
     */
    $roundEndInset(value?: SlotRoundEndInset | number) {
      if (value == null) return;
      if (value === "none") return;
      let share = value;
      if (typeof share === "string") {
        if (!Object.hasOwn(roundEndInsetSteps, share)) return;
        share = roundEndInsetSteps[share];
      }
      if (!share) return;
      return {
        class: "ui-slot-frame-slot--round-end-inset",
        style: { "--round-end-inset": `${share}` },
      };
    },
    /**
     * Renders the slot as a floating element on a corner of its parent. It
     * hangs over the corner by half its size, so a square slot is centered on
     * the corner, and a wide badge grows into the parent. `true` is the top
     * corner at the end of the row, the same as `top-end`. `start` and `end`
     * follow the text direction. A floating `box` on another slot, such as a
     * count on an icon, takes the size of that slot, and elsewhere it is one
     * line tall. `$size` sets another size.
     */
    $floating: {
      true: [floatingClass, floatingCornerClasses["top-end"]],
      "top-start": [floatingClass, floatingCornerClasses["top-start"]],
      "top-end": [floatingClass, floatingCornerClasses["top-end"]],
      "bottom-start": [floatingClass, floatingCornerClasses["bottom-start"]],
      "bottom-end": [floatingClass, floatingCornerClasses["bottom-end"]],
    },
    /**
     * Scales the slot height by the number of text rows. Use `1` to align with
     * the first row.
     */
    $rowSpan(value?: number) {
      if (value == null) return;
      return {
        style: { "--row-span": `${value}` },
      };
    },
  },
  defaultVariants: {
    $kind: "icon",
    $size(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      // A picture needs at least a line of height to be legible.
      if (variants.$kind === "thumbnail") return "xl";
      // Text and inline boxes use one line to center on the first label line.
      if (variants.$kind === "text") return "xl";
      // Let slot-frame.css size a floating box from its host slot or fall back
      // to one line.
      if (variants.$kind === "box" && variants.$floating) return "unset";
      if (variants.$kind === "box") return "xl";
      return "md";
    },
    $border(defaultValue, variants) {
      if (variants.$kind !== "thumbnail") return defaultValue;
      // The picture can share the row's color, so an edge marks its box.
      return defaultValue ?? true;
    },
    $layer(defaultValue, variants) {
      // Replace only frame's transparent default; preserve explicit colors.
      if (defaultValue !== "transparent") return defaultValue;
      // A floating slot paints its own surface.
      if (variants.$floating) return true;
      // A border derives its edge color from a layer on the same element.
      if (drawsBorder(variants)) return defaultValue;
      return getStructuralLayer(variants);
    },
    $rounded(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      if (variants.$floating) return "full";
      return "auto";
    },
    $rowSpan: 1,
    $mx(defaultValue, variants) {
      if (defaultValue != null) return defaultValue;
      // Floating slots must leave centered labels in place.
      if (variants.$floating) return "md";
      // A picture already reads as a separate box, so it keeps the default
      // label gap at any size.
      if (variants.$kind === "thumbnail") return "md";
      // Text already has glyph side bearings. Only line-tall boxes need extra
      // margin to compensate for missing bearings.
      if (variants.$kind === "text") return "md";
      return variants.$size;
    },
    $aspect(defaultValue, variants) {
      if (variants.$kind === "icon") return defaultValue ?? "square";
      // A thumbnail shows a landscape picture.
      if (variants.$kind === "thumbnail") return defaultValue ?? "4/3";
      return defaultValue;
    },
  },
  refine({ variants, addClass }) {
    // Size grouped controls to the slot, subtracting group padding and all
    // borders. Match side padding to keep icon buttons square and leave flush
    // controls unpadded. Test for "unset" to include custom sizes. Floating
    // slots still get a height from slot-frame.css.
    if (variants.$size !== "unset" || variants.$floating) {
      addClass([
        "[&>.ui-control-group]:[--slot-control-height:calc(var(--slot-height)-(var(--ak-frame-padding)+var(--ak-frame-border))*2)]",
        "[&>.ui-control-group>.ui-control:not(.ui-slot-frame--flush)]:ak-frame-p-[max(0px,calc((var(--slot-control-height)-1lh)/2-var(--ak-frame-border)))]",
      ]);
    }
    if (variants.$kind !== "icon") return;
    // A floating slot paints its own surface by default, like a slot with a
    // color.
    const painted =
      isLayerColor(variants.$layer) ||
      (!!variants.$floating && hasLayerBackground(variants));
    if (!painted) return;
    // Multi-row slots already have extra space.
    if (variants.$rowSpan !== 1) return;
    // Inset icons on painted tiles.
    addClass("[--slot-icon-scale:0.6]");
  },
});

/**
 * Uses the container's `auto` icon size when the slot keeps its default `md`
 * size. Other slot kinds retain their normal sizes.
 */
export function getIconSlotSize<Size extends string>(
  defaultValue: Size | undefined,
  variants: { $kind?: string },
) {
  if (variants.$kind !== "icon") return defaultValue;
  if (defaultValue !== "md") return defaultValue;
  return "auto" as const;
}

/**
 * The text parts of a slot frame row, such as a label and a description. It
 * fills the free space in the row and spaces its parts with the gaps of the
 * frame. Controls extend it, and so can static rows, such as dialog headers.
 */
export const slotFrameContent = cv({
  class: "ui-slot-frame-content gap-x-(--gap-text,var(--gap)) gap-y-(--gap-y)",
  variants: {
    /**
     * Arranges the parts in a row or column. `unset` omits layout styles.
     */
    $orientation: {
      unset: "",
      horizontal: "ui-slot-frame-content--orientation-horizontal flex-wrap",
      vertical: "flex flex-col",
    },
  },
  defaultVariants: {
    $orientation: "vertical",
  },
});

/**
 * Text in a slot frame row, such as a label. Controls extend it, and static
 * rows, such as badges, use it directly.
 */
export const slotFrameText = cv({
  extend: [text],
  variants: {
    /** Truncates the text to one line with an ellipsis. */
    $truncate: "truncate",
    /**
     * Fills the free space in its row, so the slots after it sit together at
     * the row end.
     */
    // Start-align growing labels even inside centered buttons.
    $grow: "ui-slot-frame-text--grow",
    /**
     * Stacks the children, which are texts that take turns, such as "Copy" and
     * "Copied". The longest one sets the width, so the element keeps its size
     * when the text changes. Set `data-show` on the text that applies now. A
     * text without it, or with `false`, keeps its room, but unlike with
     * `$show={false}`, screen readers skip it too. Beside an icon, the spaces
     * around a shorter text grow by the same factor, so the row keeps its
     * proportions. When the gap is as wide as the icon, the space at the other
     * side starts to grow twice as fast, until the text is in the middle of the
     * frame. The slot of the icon must be next to the label, so swap icons
     * inside one slot with its `$stack` variant. With `$grow` or in a frame
     * with `$p="none"`, every text starts at the same place. One text leaves
     * before the next one comes, unless the person prefers reduced motion. Long
     * texts wrap, because `$truncate` has no effect here. Wrap a text that
     * contains other elements in one more element.
     */
    $stack: "ui-slot-frame-text--stack",
    /**
     * Shows the text from a size of the nearest size container up. Below that
     * size, the text is visually hidden, but it still names its control for
     * screen readers. `true` shows it at every width, and `false` hides it at
     * every width. Outside a size container, the text shows at every width.
     * Text slots read this variant to set the room next to the text, so hide
     * labels with it, not with classes.
     * @default true
     */
    $show: {
      true: "",
      false: "ui-slot-frame-text--show-false",
      xs: "ui-slot-frame-text--show-xs",
      sm: "ui-slot-frame-text--show-sm",
      md: "ui-slot-frame-text--show-md",
      lg: "ui-slot-frame-text--show-lg",
    },
  },
  defaultVariants: { $show: true },
  refine({ variants, setVariants }) {
    if (!variants.$stack) return;
    // An ellipsis needs a block with the text, and here it is in a flex row.
    setVariants({ $truncate: false });
  },
});
