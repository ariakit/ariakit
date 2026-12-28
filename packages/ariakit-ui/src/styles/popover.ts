import { cv } from "clava";
import { button } from "./button.ts";
import { floatingFrame } from "./floating-frame.ts";
import { frameBase } from "./frame.ts";
import { scroller } from "./scroller.ts";
import { hasSelectedSurface } from "./selected.ts";

/**
 * A floating frame with open, close, and backdrop animations. Static markup
 * needs `data-open` to appear open. It sets no text size, so a popup in a
 * portal, such as a menu with `portal`, takes the text size of the document by
 * default, not of a `Shell`. Set the size on the popup, such as with `text-sm`.
 */
export const popover = cv({
  extend: [floatingFrame],
  class: [
    "ui-popover",
    // Animate only opacity. A display transition would delay removal of the
    // hidden backdrop. Classes preserve the order with other backdrop
    // utilities.
    "ui-backdrop:transition-opacity ui-backdrop:duration-250 ui-backdrop:ease-[ease]",
    "motion-reduce:ui-backdrop:transition-none",
    // Remove the transition itself so state-specific durations can't delay
    // hiding. The reduced-motion class sorts after caller styles.
    "motion-reduce:transition-none",
  ],
});

/**
 * The element that Ariakit positions around a popup, through the `wrapperProps`
 * of the popup. The Ariakit UI popup style components apply it and take its
 * variants as props. With an Ariakit component, pass `popoverPositioner.jsx()`
 * to `wrapperProps`.
 */
export const popoverPositioner = cv({
  variants: {
    /**
     * Slides a popup that several anchors share when it moves to another
     * anchor. Ariakit adds `data-enter` to the popup after its first paint,
     * which comes after the default positioning puts it at its first anchor, so
     * the slide waits for it, and the popup does not travel when it opens. A
     * custom `updatePosition` that places the popup after that paint makes it
     * travel from where the positioner starts. The popup needs its own enter
     * animation for that order, which the `popover` style recipe has. Reduced
     * motion turns the slide off. In a scroll container, an open popup trails
     * its anchor while the container scrolls.
     */
    $slide: "ui-popover-positioner--slide",
  },
});

/**
 * A button that opens a popover. `$selectedOffset`, `$selectedPush`, and
 * `$selectedLighten` also paint while the popover is open.
 */
export const popoverDisclosure = cv({
  extend: [button],
  refine({ variants, addClass }) {
    if (!hasSelectedSurface(variants)) return;
    // Limit this to popover disclosures. A shared ui-selected rule would also
    // match long-lived expanded states like nav sections, sidebar toggles and
    // comboboxes.
    addClass([
      "ui-popover-disclosure--surface",
      "[--selected-push:initial] [--selected-lighten:initial]",
      "aria-expanded:ak-state-(--selected-offset,0)",
      "aria-expanded:ak-state-push-(--selected-push,0)",
      "aria-expanded:ak-state-lighten-(--selected-lighten,0)",
      "aria-expanded:ui-hover:ak-state-(--selected-offset,0)",
      "aria-expanded:ui-hover:ak-state-push-(--selected-push,0)",
      "aria-expanded:ui-hover:ak-state-lighten-(--selected-lighten,0)",
    ]);
  },
});

/** A button that closes a popover. */
export const popoverDismiss = cv({
  extend: [button],
});

/**
 * A scrollable viewport that uses the popover surface without painting its own.
 */
export const popoverScroller = cv({
  extend: [frameBase, scroller],
  class: "ui-popover-scroller",
  defaultVariants: {
    $cover: true,
  },
});

/** A prominent heading for a popover. */
export const popoverHeading = cv({
  class: "text-lg font-medium",
});

/** Muted description text for a popover. */
export const popoverDescription = cv({
  class: "ak-ink-80",
});
