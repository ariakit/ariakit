import { useSafeLayoutEffect } from "@ariakit/react-utils";
import { getWindow } from "@ariakit/utils";
import * as React from "react";
import { observeScroller } from "./use-scroller.react.ts";

// Zoom and fractional sizes can leave the area a few pixels from its end.
const FOLLOW_TOLERANCE = 4;

export interface UseStickToEndOptions {
  /** Whether the area stays at its end. */
  enabled?: boolean;
  /** The axis of the end. Defaults to `y`. */
  axis?: "x" | "y";
}

/**
 * Keeps a scroll area at its end while its content grows, such as a chat log.
 * It lets go when the person scrolls away from the end, and follows again when
 * the area gets back there. Returns whether it follows the end now.
 */
export function useStickToEnd(
  element: HTMLElement | null,
  { enabled = false, axis = "y" }: UseStickToEndOptions = {},
) {
  // Server HTML counts as following, so a button that goes to the end doesn't
  // show before script moves the area there.
  const [following, setFollowing] = React.useState(true);

  useSafeLayoutEffect(() => {
    if (!element) return;
    if (!enabled) return;
    let follows = true;
    // Where the area last was at its end. It stays while a person scrolls away,
    // so the small steps of a slow scroll add up.
    let endOffset = 0;
    let lastOffset = 0;
    let lastMaxOffset = 0;
    // A scroll event can see a new size before the resize callback, so this
    // stays until the area can move.
    let endMoved = false;
    // An area that hides loses its scroll position. That isn't the person
    // scrolling away.
    let wasHidden = true;

    const getMaxOffset = () =>
      axis === "x"
        ? element.scrollWidth - element.clientWidth
        : element.scrollHeight - element.clientHeight;

    const getOffset = () => {
      // Right-to-left text scrolls from 0 to a negative end.
      const offset =
        axis === "x" ? Math.abs(element.scrollLeft) : element.scrollTop;
      // Safari goes past the end for a moment and then bounces back.
      return Math.min(offset, getMaxOffset());
    };

    const goToEnd = () => {
      const max = getMaxOffset();
      if (axis === "x") {
        const { direction } = getWindow(element).getComputedStyle(element);
        const left = direction === "rtl" ? -max : max;
        element.scrollTo({ left, behavior: "instant" });
      } else {
        element.scrollTo({ top: max, behavior: "instant" });
      }
    };

    const read = () => {
      const offset = getOffset();
      const maxOffset = getMaxOffset();
      const movedForward = offset > lastOffset;
      if (wasHidden || maxOffset !== lastMaxOffset) {
        endMoved = true;
      }
      // Shorter content brings the area back to its end.
      const endMovedBack = maxOffset < lastMaxOffset;
      lastOffset = offset;
      lastMaxOffset = maxOffset;
      const atEnd = maxOffset - offset <= FOLLOW_TOLERANCE;
      if (atEnd && (movedForward || endMovedBack || wasHidden)) {
        follows = true;
        endOffset = offset;
      } else if (!wasHidden && offset < endOffset - 1) {
        // New content moves the end away, but only a person moves the area
        // back.
        follows = false;
      }
    };

    const update = (canMove: boolean) => {
      if (!element.getClientRects().length) {
        wasHidden = true;
        return;
      }
      // A scroll can be ahead of its event, so read it before moving the area.
      read();
      setFollowing(follows);
      if (!canMove) return;
      if (follows && endMoved) {
        goToEnd();
        lastOffset = getOffset();
        endOffset = lastOffset;
      }
      endMoved = false;
      wasHidden = false;
    };

    const onScroll = () => update(false);
    const onChange = () => update(true);
    // Move the area before the first paint.
    onChange();
    const stopObserver = observeScroller(element, onChange);
    element.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      stopObserver();
      element.removeEventListener("scroll", onScroll);
    };
  }, [element, enabled, axis]);

  return enabled && following;
}
