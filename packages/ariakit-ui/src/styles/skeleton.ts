import { cv, cx } from "clava";
import { frame } from "./frame.ts";

const WEIGHT_STEPS = { light: 1, normal: 2, medium: 4, bold: 6 } as const;

/**
 * The loading area. It owns the animation, so all parts inside it move in step.
 * Parts outside a root never animate.
 */
export const skeleton = cv({
  class: "ui-skeleton",
  variants: {
    /**
     * Sets the animation of the parts. `shimmer` moves a highlight across each
     * part and falls back to `pulse` with reduced motion. `pulse` fades the
     * whole area.
     */
    $animate: {
      shimmer: "ui-skeleton--animate-shimmer motion-reduce:animate-pulse",
      pulse: "animate-pulse",
      false: "",
    },
  },
  defaultVariants: {
    $animate: "shimmer",
  },
});

const shimmerInsetEdge = cx(
  "ui-skeleton-shimmer-inset-edge",
  // This class overrides the `frameBase` ring during shimmer.
  "ui-skeleton-shimmer:ring-0",
);

/** Shared tint, edge, and highlight for every skeleton part. */
const skeletonBase = cv({
  extend: [frame],
  class: "ui-skeleton-base",
  variants: {
    /** Sets the tint strength against the parent surface. */
    $weight: { light: "", normal: "", medium: "", bold: "" },
    /** Sets the edge type; forced colors use an outline instead. */
    $borderType: {
      // The outline supplies the forced-colors edge without a real border that
      // would change the size.
      inset: "forced-colors:ak-frame-border-0!",
    },
  },
  defaultVariants: {
    $weight: "normal",
    $p: "none",
    $border: true,
    // The edge grows with the contrast preference, so parts stay visible when a
    // lighter tint would disappear.
    $edgeWeight: "adaptive",
    $borderType(defaultValue) {
      // The frame resolves an unset border type to `auto`.
      if (defaultValue === undefined) return "inset";
      if (defaultValue === "auto") return "inset";
      return defaultValue;
    },
    $lightnessOffset(defaultValue, variants) {
      if (defaultValue != null) {
        return defaultValue;
      }
      if (variants.$weight == null) {
        return WEIGHT_STEPS.normal;
      }
      return WEIGHT_STEPS[variants.$weight];
    },
  },
});

/** A rectangular placeholder, such as for an image or a card. */
export const skeletonBox = cv({
  extend: [skeletonBase],
  class: [
    "ui-skeleton-box ui-skeleton-shimmer-before",
    // Use an outline class so the forced-colors edge overrides caller styles.
    "forced-colors:outline",
  ],
  variants: {
    $borderType: { inset: shimmerInsetEdge },
  },
  defaultVariants: {
    $rounded: "md",
  },
});

/** A round placeholder, such as for an avatar. */
export const skeletonCircle = cv({
  extend: [skeletonBase],
  class: [
    "ui-skeleton-circle ui-skeleton-shimmer-before",
    // As on the box, keep the outline as a class to override caller styles in
    // forced colors.
    "forced-colors:outline",
  ],
  variants: {
    $borderType: { inset: shimmerInsetEdge },
  },
  defaultVariants: {
    $rounded: "full",
    // Stay round inside padded frames, which would otherwise reduce the radius
    // to follow their corners.
    $forceRounded: true,
  },
});

/**
 * A placeholder for one line of text. It takes the height of one line box and
 * paints a bar about as tall as the letters with ascenders and descenders, so
 * text that replaces it does not move the layout.
 */
export const skeletonLine = cv({
  extend: [skeletonBase],
  class: [
    "ui-skeleton-line",
    // The bar needs its own outline class to override caller styles in forced
    // colors.
    "forced-colors:before:outline",
  ],
  defaultVariants: {
    // About a quarter of the bar height.
    $rounded: "sm",
    // Bars sit away from frame corners, so tight frames needn't reduce their
    // radius.
    $forceRounded: true,
    // The bar draws its own ring.
    $borderType: "unset",
    // Increase tint contrast instead of outlining thin bars in high contrast.
    $border: false,
    $lightnessOffset: false,
    $lightnessPush(defaultValue, variants) {
      if (defaultValue != null) {
        return defaultValue;
      }
      // A caller offset replaces the weight-based push, including `0`, which
      // pins the parent lightness.
      if (
        variants.$lightnessOffset != null &&
        variants.$lightnessOffset !== false
      ) {
        return defaultValue;
      }
      if (variants.$weight == null) {
        return WEIGHT_STEPS.normal;
      }
      return WEIGHT_STEPS[variants.$weight];
    },
  },
});

/**
 * Paints its only child as the placeholder, so the child keeps its own size and
 * corners. Use it for controls such as buttons, badges, and inputs. The child
 * must generate its own box, because the highlight cannot be clipped to inline
 * text, such as a link or a key. Use a line placeholder for text. Inputs,
 * selects, and textareas show the tint without the shimmer highlight.
 */
export const skeletonFill = cv({
  extend: [skeletonBase],
  class: [
    "ui-skeleton-fill",
    // Keep these rules as classes to sort with child utilities. Use !important
    // to replace the child's own paint.
    "*:bg-(--skeleton-tint)! *:bg-none! *:text-transparent!",
    "*:border-transparent! *:[box-shadow:inset_0_0_0_var(--border-width)_var(--skeleton-edge)]!",
    // A boxless wrapper can't fade. Use a class to match the child's timing to
    // the other parts and keep its order with child utilities.
    "*:[transition:opacity_var(--default-transition-duration)_var(--default-transition-timing-function)]!",
    // Forced colors replace transparent text, so match the background and set a
    // separate outline color. Class variants preserve order with child styles.
    "forced-colors:*:text-[Canvas]! forced-colors:*:outline",
    // This class overrides the child's `ak-outline` color.
    "forced-colors:*:outline-[CanvasText]",
    // A class keeps nested visibility in order with descendants' utilities.
    "*:*:invisible",
  ],
  defaultVariants: {
    $borderType: "unset",
    // A frame wrapper would make the child's corners concentric with it, so the
    // child would change shape while it loads.
    $frame: false,
  },
});

/** Fades in content that replaces a skeleton placeholder. */
export const skeletonReveal = cv({
  class: "motion-safe:animate-ui-skeleton-reveal",
});
