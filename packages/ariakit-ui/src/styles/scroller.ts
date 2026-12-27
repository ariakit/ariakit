import { cv } from "clava";

/**
 * The box of a scroll area. Its scrollbar is a pill that takes its room from
 * the padding of the box, so the content doesn't move when the padding is as
 * wide as the bar. Firefox and touch screens keep the bar of the system, except
 * that Firefox also shows the pill of `$scrollbar="overlay"`.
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
     * time. `none` never shows it and keeps no room for it, for an area that
     * shows in another way that there is more, such as content that fades out
     * at its end. `overlay` shows it over the content while the pointer or the
     * keyboard focus is in the area, and it takes no room, so a surface or an
     * image in the area reaches the edge. It needs a `scrollerFrame` around the
     * area, a `scrollerContent` in it, and a `scrollerThumb` after it for each
     * direction in which the area scrolls. The `Scroller` component renders all
     * of them. Without the frame, and on touch screens, it's the same as
     * `auto`. In a frame, an area without a thumb shows no scrollbar.
     */
    $scrollbar: {
      auto: "",
      always: "ui-scroller--always",
      hover: "ui-scroller--hover",
      none: "ui-scroller--none",
      overlay: "ui-scroller--overlay",
    },
  },
  defaultVariants: {
    $scrollbar: "auto",
  },
});

/**
 * The box around a `scroller` with `$scrollbar="overlay"`. The area fills it,
 * and each `scrollerThumb` goes after the area.
 */
export const scrollerFrame = cv({
  class: "ui-scroller-frame",
});

/**
 * The only child of a `scroller` with `$scrollbar="overlay"`, or the one that
 * is as large as everything in the area. Its size sets the length of the
 * `scrollerThumb`.
 */
export const scrollerContent = cv({
  class: "ui-scroller-content",
  variants: {
    /**
     * Makes the box at least as wide as its widest child, which the horizontal
     * `scrollerThumb` needs. Leave it out in an area that scrolls only up and
     * down, so long text in it can truncate or break, and an area in it can
     * scroll sideways itself.
     */
    $fitContent: "ui-scroller-content--fit-content",
  },
});

/**
 * The scrollbar of a `scroller` with `$scrollbar="overlay"`: a pill over the
 * content that follows the scroll. The styles alone draw it. The
 * `ScrollerThumb` component also lets people drag it, and shows it while an
 * element in the area has the keyboard focus.
 */
export const scrollerThumb = cv({
  class: "ui-scroller-thumb",
  variants: {
    /** The direction in which the area scrolls. */
    $orientation: {
      vertical: "ui-scroller-thumb--vertical",
      horizontal: "ui-scroller-thumb--horizontal",
    },
  },
  defaultVariants: {
    $orientation: "vertical",
  },
});
