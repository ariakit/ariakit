import { cv } from "clava";

/** A line between two sections. */
export const separator = cv({
  class: "w-full border-t",
  variants: {
    /** Sets the style of the line. */
    $line: {
      solid: "border-solid",
      dashed: "border-dashed",
    },
  },
  defaultVariants: {
    $line: "dashed",
  },
});
