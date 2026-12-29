import { cv } from "clava";
import { control } from "./control.ts";

/** The styles of a button. */
export const button = cv({
  extend: [control],
  class: ["ui-button", "font-medium"],
  variants: {
    /** The look of the button. */
    $kind: {
      plain: "bg-transparent",
      brand: "bg-brand text-white",
      danger: "bg-danger text-white",
    },
  },
  defaultVariants: {
    $kind: "plain",
  },
});
