import { cv } from "clava";

/**
 * The scrollbar of every scroll area: a pill that takes its room from the
 * padding of the area, so the content doesn't move when the padding is as wide
 * as the bar. Firefox and touch screens keep the bar of the system.
 */
export const scrollbar = cv({
  class: "ui-scrollbar",
  variants: {
    /**
     * Sets when the scrollbar shows. `auto`, the default, follows the system:
     * it shows the pill where scrollbars always show, and the bar of the system
     * where they show only during a scroll. `always` shows the pill whenever
     * there is more content to scroll to. `hover` shows it while the pointer or
     * the focus is in the area, and keeps its room the rest of the time.
     */
    $scrollbar: {
      auto: "",
      always: "ui-scrollbar--always",
      hover: "ui-scrollbar--hover",
    },
  },
  defaultVariants: {
    $scrollbar: "auto",
  },
});
