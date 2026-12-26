import { cv } from "clava";

/**
 * The box of a scroll area. Its scrollbar is a pill that takes its room from
 * the padding of the box, so the content doesn't move when the padding is as
 * wide as the bar. Firefox and touch screens keep the bar of the system.
 */
export const scroller = cv({
  class: "ui-scroller",
  variants: {
    /**
     * Sets when the scrollbar shows. `auto`, the default, follows the system:
     * it shows the pill where scrollbars always show, and the bar of the system
     * where they show only during a scroll. Safari always shows the bar of the
     * system, because it can't tell the two apart. `always` shows the pill
     * whenever there is more content to scroll to. `hover` shows it while the
     * pointer or the focus is in the area, and keeps its room the rest of the
     * time.
     */
    $scrollbar: {
      auto: "",
      always: "ui-scroller--always",
      hover: "ui-scroller--hover",
    },
  },
  defaultVariants: {
    $scrollbar: "auto",
  },
});
