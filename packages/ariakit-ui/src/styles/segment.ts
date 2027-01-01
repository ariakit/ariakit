import { cv, cx } from "clava";
import type { VariantProps } from "clava";
import { getPaddingValue, isAutoGap } from "../utils/styles.ts";
import { frame } from "./frame.ts";
import { hasLayerBackground } from "./layer.ts";
import { paintsSurface, selected } from "./selected.ts";

// The group publishes whether it has a surface. With `1`, the thumb lightens
// the surface. With `0`, it moves away from the surface around the group, like
// the fill of a button.
const SEGMENT_LIGHTEN = "calc(2 * var(--segment-surface, 1))";
const SEGMENT_PUSH = "calc(2 * (1 - var(--segment-surface, 1)))";

/** Whether the caller colors the thumb of a segment in another way. */
function hasOwnThumb(variants: VariantProps<typeof frame>) {
  if (variants.$invert) return true;
  if (variants.$lighten) return true;
  return variants.$layer !== true;
}

/** Whether the caller shades the thumb of a segment instead of lifting it. */
function shadesThumb(variants: VariantProps<typeof selected>) {
  if (paintsSurface(variants.$selectedOffset)) return true;
  if (variants.$selectedPush === SEGMENT_PUSH) return false;
  return paintsSurface(variants.$selectedPush);
}

/** The classes of the segmented kind, for extenders that replace `$kind`. */
export const segmentClass = cx(
  "ui-segment-base not-ui-selected:ak-layer-color-(--ak-layer-parent)",
  "not-ui-selected:ak-layer-lighten-0 not-ui-selected:ak-layer-offset-0",
  // Keep the selected offset on hover since pressing a settled segment can't
  // change it.
  "ui-settled:ui-hover:ak-state-(--selected-offset,0)",
  // In forced colors, a ring inside the segment would look like the edge that
  // marks the selected one. Widen it by the padding that the group lacks.
  "ui-focus-visible-within:forced-colors:outline-[max(2px,4px-var(--segment-inset,3px))]!",
);

/**
 * Adds the segmented kind to a button-like item. The selected item is the thumb
 * of a `segmentGroup`.
 */
export const segment = cv({
  extend: [frame, selected],
  variants: {
    /**
     * Makes the item a segment, where only the selected item paints, as the
     * thumb of its group.
     */
    $kind: { segmented: segmentClass },
    /**
     * Lifts the selected surface with a thin edge and a small shadow, which
     * show only in a group with a surface. It's on by default for a segment,
     * except with `$selectedOffset`, or your own `$selectedPush`, which shade
     * the thumb instead of lifting it.
     */
    $selectedShadow: "ui-segment--selected-shadow",
  },
  defaultVariants: {
    // Computed defaults run after static ones, so these replace the defaults of
    // extenders, such as a tab. Caller values still win.
    $layer(defaultValue, variants) {
      if (variants.$kind !== "segmented") return defaultValue;
      return true;
    },
    $lightnessOffset(defaultValue, variants) {
      if (variants.$kind !== "segmented") return defaultValue;
      return false;
    },
    // Idle segments dim their text, which inherits into slots. Hover and the
    // thumb restore full ink.
    $ink(defaultValue, variants) {
      if (variants.$kind !== "segmented") return defaultValue;
      return defaultValue ?? 70;
    },
    $selectedInk(defaultValue, variants) {
      if (variants.$kind !== "segmented") return defaultValue;
      return defaultValue ?? 100;
    },
    // Both thumbs are two steps from the surface behind the segments, one step
    // past hover.
    $selectedLighten(defaultValue, variants) {
      if (variants.$kind !== "segmented") return defaultValue;
      if (hasOwnThumb(variants)) return false;
      if (shadesThumb(variants)) return false;
      return SEGMENT_LIGHTEN;
    },
    $selectedPush(defaultValue, variants) {
      if (variants.$kind !== "segmented") return defaultValue;
      if (hasOwnThumb(variants)) return false;
      if (paintsSurface(variants.$selectedOffset)) return false;
      // Another lighten is the caller's own thumb, in any group.
      if (variants.$selectedLighten === SEGMENT_LIGHTEN) return SEGMENT_PUSH;
      if (paintsSurface(variants.$selectedLighten)) return false;
      return SEGMENT_PUSH;
    },
    $selectedShadow(defaultValue, variants) {
      if (variants.$kind !== "segmented") return defaultValue;
      return defaultValue ?? !shadesThumb(variants);
    },
    $lighten(defaultValue, variants) {
      if (variants.$kind !== "segmented") return defaultValue;
      return false;
    },
    // With the padding of the group, a segment is as tall as a button. Keep one
    // step in groups with more padding.
    $p(defaultValue, variants) {
      if (variants.$kind !== "segmented") return defaultValue;
      if (defaultValue == null) return defaultValue;
      if (defaultValue === "none") return defaultValue;
      if (defaultValue === "unset") return defaultValue;
      return `max(${getPaddingValue(1)}, ${getPaddingValue(defaultValue)} - var(--segment-inset, 0px))`;
    },
    $rounded(defaultValue, variants) {
      if (variants.$kind !== "segmented") return defaultValue;
      return "md";
    },
    // The edge shows only in high contrast, unless the caller sets a weight.
    $border(defaultValue, variants) {
      if (variants.$kind !== "segmented") return defaultValue;
      return defaultValue ?? true;
    },
    $edgeWeight(defaultValue, variants) {
      if (variants.$kind !== "segmented") return defaultValue;
      return defaultValue ?? "adaptive";
    },
    $borderType(defaultValue, variants) {
      if (variants.$kind !== "segmented") return defaultValue;
      if (variants.$border === false) return defaultValue;
      if (variants.$edgeWeight !== "adaptive") return defaultValue;
      // A hidden border would still make the segments taller on dark surfaces.
      return "inset";
    },
  },
  refine({ variants, addClass }) {
    if (variants.$kind !== "segmented") return;
    if (variants.$invert) {
      // Only the thumb inverts. Idle segments keep the color of the group, so
      // their text stays readable on it.
      addClass([
        "not-ui-selected:[--layer-lightness-multiplier:1]",
        "not-ui-selected:ak-layer-push-0",
        // The lightness bounds of an inverted surface would move the idle layer
        // away from the group, such as from a black group in high contrast.
        "not-ui-selected:ak-layer-min-0",
        "not-ui-selected:ak-layer-max-100",
      ]);
    }
    if (variants.$edgeWeight === "adaptive") {
      addClass([
        "not-ui-selected:border-transparent",
        "not-ui-selected:ring-0",
        // A transparent border would hide the only selection indicator in
        // forced colors. Override the disabled color too.
        "not-ui-selected:forced-colors:border-[Canvas]!",
        // Extenders can keep a faint edge on disabled items.
        "[--disabled-border:transparent]!",
      ]);
      return;
    }
    // Segments with visible edges keep them while disabled, so the row of cells
    // stays closed.
    addClass([
      "[--disabled-border:var(--ak-edge)]",
      // With edges on every cell, mark selection with a second pixel. As
      // contrast increases and the fill fades, widen the mark and shift it
      // toward the text color. Forced colors need an inset outline because
      // shadows and fills disappear.
      "inset-ring-[color-mix(in_oklab,currentColor_calc(var(--contrast)*1%),var(--ak-edge))]",
      "ui-selected:inset-ring-[calc(1px+var(--contrast)*0.01px)]",
      "ui-selected:forced-colors:outline-2",
      // The focus ring replaces this mark, so focus stays visible.
      "ui-selected:forced-colors:not-ui-focus-visible-within:-outline-offset-4",
    ]);
  },
});

/**
 * The classes of a frame that scrolls sideways as the viewport of a `carousel`
 * root, such as a segmented group or a horizontal navigation. The root paints
 * the surface and the edge of the frame, so the fade of the viewport fades only
 * the items. The frame covers the root, so it takes the padding and the corners
 * of the root. Outside a carousel, the frame scrolls without fades.
 */
export const carouselFrameClass = cx(
  "ui-carousel-frame",
  // Use classes so `tabStrip` can override the inset and scroll padding. Add
  // the fade width to the larger of the button space and `--carousel-clear`
  // to keep focused items visible. Outside carousels only the padding applies.
  "[--carousel-inset:calc(var(--ak-frame-padding)+max(var(--carousel-button-space,0px),var(--carousel-clear,0px))+var(--carousel-fade-size,0px))]",
  "scroll-px-(--carousel-inset)",
  // Read the layer outside the root, so the frame matches the root instead of
  // shading its surface again.
  "[.ui-carousel>&]:ak-outset",
);

type GroupVariants = VariantProps<typeof frame>;

/** Whether a group paints a surface behind its items. */
function hasGroupSurface(variants: GroupVariants) {
  // A tab list uses `$fade` for the ends of its row, not for its layer. Fading
  // alone paints no surface.
  return hasLayerBackground({ ...variants, $fade: undefined });
}

/** Whether a group shows its box, with a surface or an edge. */
function hasGroupBox(variants: GroupVariants) {
  if (variants.$border) return true;
  return hasGroupSurface(variants);
}

/** Whether a padding value is zero. Expressions, such as `calc()`, are not. */
export function isZeroPadding(value: unknown) {
  if (value === "none") return true;
  if (typeof value === "string") return Number.parseFloat(value) === 0;
  return value === 0;
}

/**
 * Whether the automatic gap of a group, which follows its padding, would let
 * the items touch with nothing around them that holds them together. Such a
 * group needs a gap of its own.
 */
export function hasLooseItems(variants: GroupVariants) {
  if (variants.$gap != null && !isAutoGap(variants.$gap)) return false;
  if (!isZeroPadding(variants.$p)) return false;
  return !hasGroupBox(variants);
}

/**
 * Adds the segmented kind to a group of segments. On a surface, the group looks
 * like one button, with the selected segment lifted inside it. Without one, the
 * segments look like a row of buttons, and the selected one is filled. A group
 * that doesn't fit its container scrolls, so every segment stays reachable. In
 * the style components, it scrolls in a `carousel` row, which fades the
 * segments at each end and shows buttons that scroll it with a fine pointer. A
 * stretched group shares its width and truncates labels instead.
 */
export const segmentGroup = cv({
  extend: [frame],
  variants: {
    /**
     * Holds segmented items on a shaded surface with the height of a button.
     * The items have the corners of a button, which `$rounded` sets. Set
     * `$layer="transparent"` for a row of buttons without the surface, and also
     * `$border` for an edge in place of the surface.
     */
    $kind: {
      segmented: "ui-segment-group",
    },
  },
  defaultVariants: {
    $layer(defaultValue, variants) {
      if (variants.$kind !== "segmented") return defaultValue;
      return true;
    },
    // Shade the track toward the text color, like the fill of a button.
    // Darkening it would leave a hole on dark surfaces.
    $lightnessOffset(defaultValue, variants) {
      if (variants.$kind !== "segmented") return defaultValue;
      if (defaultValue != null) return defaultValue;
      if (variants.$layer !== true) return defaultValue;
      // Offsets add to explicit shifts.
      if (variants.$lighten) return defaultValue;
      if (variants.$darken) return defaultValue;
      if (variants.$lightnessPush) return defaultValue;
      return true;
    },
    $rounded(defaultValue, variants) {
      if (variants.$kind !== "segmented") return defaultValue;
      return "md";
    },
    // The segments keep the radius of a button, and the group adds its padding
    // to it.
    $innerRounded(defaultValue, variants) {
      if (variants.$kind !== "segmented") return defaultValue;
      return true;
    },
    // Room for the focus ring, which the group clips at its padding box.
    $p(defaultValue, variants) {
      if (variants.$kind !== "segmented") return defaultValue;
      return hasGroupBox(variants) ? "2px" : "none";
    },
    $edgeWeight(defaultValue, variants) {
      if (variants.$kind !== "segmented") return defaultValue;
      if (variants.$edgeRaw) return defaultValue;
      return defaultValue ?? "light";
    },
  },
  refine({ variants, addClass, setVariants }) {
    if (variants.$kind !== "segmented") return;
    if (hasLooseItems(variants)) {
      setVariants({ $gap: 1 });
    }
    // A group that doesn't fit scrolls, which clips the shadow of the thumb at
    // the padding box. The focus ring fits inside it.
    addClass(carouselFrameClass);
    // An edge alone gives the thumb no surface to lighten.
    if (hasGroupSurface(variants)) return;
    addClass("ui-segment-group--plain");
  },
});
