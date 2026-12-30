import { cv } from "clava";
import { getSpacing } from "../utils/styles.ts";

/** A box with a border and some space around its content. */
export const frame = cv({
  class: "ui-frame border",
  variants: {
    /** The space around the content. */
    $p: (value: number | string) => ({
      style: { "--frame-padding": getSpacing(value) },
    }),
  },
  defaultVariants: {
    $p: 4,
  },
});
