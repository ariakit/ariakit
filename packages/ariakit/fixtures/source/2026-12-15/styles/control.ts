import { cv } from "clava";
import { frame } from "./frame.ts";

/** What each control has, such as a button or an input. */
export const control = cv({
  extend: [frame],
  class: [
    "ui-control",
    // Touch screens need a larger target.
    "touch-manipulation select-none",
  ],
  variants: {
    /** Makes the control as wide as its container. */
    $wide: "w-full",
  },
  defaultVariants: {
    $p: 2,
  },
});
