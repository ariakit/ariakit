import { cv } from "clava";
import { frame } from "./frame.ts";

/**
 * A frame that floats over the page, with a lightened canvas surface, a border,
 * a shadow, and `2xl` corners. It is the look of a popover on an element that
 * doesn't open or close, such as a floating toolbar, a bar of actions for
 * selected items, or map controls. It doesn't position itself. The `popover`
 * style recipe extends it with the open and close animations.
 */
export const floatingFrame = cv({
  extend: [frame],
  variants: {
    /** Sets the surface shadow. Use `none` to omit it. */
    $shadow: {
      none: "",
      md: "shadow-md",
      xl: "shadow-xl",
    },
  },
  defaultVariants: {
    $layer: "canvas",
    $shadow: "xl",
    $rounded: "2xl",
    // A floating frame sits outside the parent padding, so using it to
    // calculate the radius would misalign corners.
    $forceRounded: true,
    $p: 4,
    $lighten: true,
    $border: true,
  },
});
