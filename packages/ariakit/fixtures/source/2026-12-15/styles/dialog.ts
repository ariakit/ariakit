import { cv } from "clava";

/** A surface above the page. */
export const dialog = cv({
  class: "ui-dialog flex-col gap-4 border bg-canvas data-open:flex",
  variants: {
    /** Sets the place of the dialog. */
    $placement: {
      center: "",
      end: "ui-dialog-end",
    },
  },
  defaultVariants: {
    $placement: "center",
  },
});
