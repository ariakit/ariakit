import { useMergeRefs } from "@ariakit/react-utils";
import { getWindow } from "@ariakit/utils";
import type { VariantProps } from "clava";
import { splitProps } from "clava";
import * as React from "react";
import { scrollerThumb } from "../styles/scroller.ts";

// Only Firefox reports lines. It scrolls the height of a line of text for each
// one, which is about this with the default font.
const WHEEL_LINE_HEIGHT = 20;

/**
 * Returns a delta of a wheel event in pixels. Firefox reports pages when the
 * system scrolls by them, and lines when a script reads `deltaMode` before the
 * deltas, so read the delta first.
 */
function getWheelPixels(delta: number, pageSize: number, event: WheelEvent) {
  if (event.deltaMode === event.DOM_DELTA_LINE) {
    return delta * WHEEL_LINE_HEIGHT;
  }
  if (event.deltaMode === event.DOM_DELTA_PAGE) return delta * pageSize;
  return delta;
}

export interface ScrollerThumbProps
  extends React.ComponentProps<"div">, VariantProps<typeof scrollerThumb> {
  /** The scroll area that the thumb scrolls. */
  scrollerRef: React.RefObject<HTMLElement | null>;
}

/**
 * Renders the scrollbar of a `scroller` with `$scrollbar="overlay"`, over the
 * content. People can drag it, and the wheel works over it. Put it after the
 * area. It's hidden from assistive technologies, which read the area itself.
 * @example
 * <div {...scrollerFrame.jsx()}>
 *   <div ref={ref} {...scroller.jsx({ $scrollbar: "overlay" })}>
 *     <div {...scrollerContent.jsx()}>{children}</div>
 *   </div>
 *   <ScrollerThumb scrollerRef={ref} />
 * </div>
 */
export function ScrollerThumb({
  ref,
  scrollerRef,
  ...props
}: ScrollerThumbProps) {
  const [variantProps, rest] = splitProps(props, scrollerThumb);
  const thumbRef = React.useRef<HTMLDivElement>(null);
  const mergedRef = useMergeRefs(ref, thumbRef);
  const horizontal = variantProps.$orientation === "horizontal";

  React.useEffect(() => {
    const thumb = thumbRef.current;
    if (!thumb) return;
    const controller = new AbortController();
    const { signal } = controller;

    const onPointerDown = (event: PointerEvent) => {
      const scroller = scrollerRef.current;
      if (!scroller) return;
      if (event.button !== 0) return;
      const getDistance = () =>
        horizontal
          ? scroller.scrollWidth - scroller.clientWidth
          : scroller.scrollHeight - scroller.clientHeight;
      // How far the area scrolls for each pixel that the thumb moves.
      const getRatio = (distance: number) => {
        const style = getWindow(thumb).getComputedStyle(thumb);
        // The free space of the track, which the thumb crosses while the area
        // scrolls from its start to its end.
        const space = horizontal
          ? parseFloat(style.left) + parseFloat(style.right)
          : parseFloat(style.top) + parseFloat(style.bottom);
        return space > 0 ? distance / space : 0;
      };
      const getPosition = () =>
        horizontal ? scroller.scrollLeft : scroller.scrollTop;
      const getPointer = ({ clientX, clientY }: PointerEvent) =>
        horizontal ? clientX : clientY;
      let distance = getDistance();
      let position = getPosition();
      let pointer = getPointer(event);
      const onPointerMove = (moveEvent: PointerEvent) => {
        const nextDistance = getDistance();
        // The thumb gets its new length one frame after the content changes.
        // With the smaller distance, a move in between can't go too far.
        const ratio = getRatio(Math.min(distance, nextDistance));
        if (nextDistance !== distance) {
          // The content changed, such as in a list that loads more items. Go on
          // from the place that shows, so it doesn't jump.
          distance = nextDistance;
          position = getPosition();
        }
        const nextPointer = getPointer(moveEvent);
        // It can go past the ends, so the thumb waits there for the pointer.
        position += (nextPointer - pointer) * ratio;
        pointer = nextPointer;
        // The area can have a smooth scroll, which would lag behind.
        scroller.scrollTo({
          [horizontal ? "left" : "top"]: position,
          behavior: "instant",
        });
      };
      thumb.setPointerCapture(event.pointerId);
      thumb.addEventListener("pointermove", onPointerMove, { signal });
      const onEnd = () => {
        thumb.removeEventListener("pointermove", onPointerMove);
      };
      thumb.addEventListener("lostpointercapture", onEnd, {
        signal,
        once: true,
      });
    };

    // Keep the focus and the text selection, as a scrollbar does.
    const onMouseDown = (event: MouseEvent) => event.preventDefault();

    // The thumb isn't in the area, so the wheel would scroll what is around
    // them. At the end of the area, it does, unless the area contains it.
    const onWheel = (event: WheelEvent) => {
      const scroller = scrollerRef.current;
      if (!scroller) return;
      // A pinch on a trackpad, which zooms the page.
      if (event.ctrlKey) return;
      // The page scrolls with the gesture already, so don't scroll twice.
      if (!event.cancelable) return;
      // Firefox can report a wheel with Shift, which scrolls sideways, as a
      // vertical one.
      const shifted = event.shiftKey && !event.deltaX;
      const deltaX = getWheelPixels(
        shifted ? event.deltaY : event.deltaX,
        scroller.clientWidth,
        event,
      );
      const deltaY = shifted
        ? 0
        : getWheelPixels(event.deltaY, scroller.clientHeight, event);
      const { scrollLeft, scrollTop } = scroller;
      const style = getWindow(scroller).getComputedStyle(scroller);
      // A script can scroll hidden overflow, but people can't.
      scroller.scrollBy({
        left: style.overflowX === "hidden" ? 0 : deltaX,
        top: style.overflowY === "hidden" ? 0 : deltaY,
        behavior: "instant",
      });
      const sideways = Math.abs(deltaX) > Math.abs(deltaY);
      const overscroll = sideways
        ? style.overscrollBehaviorX
        : style.overscrollBehaviorY;
      const moved =
        scroller.scrollLeft !== scrollLeft || scroller.scrollTop !== scrollTop;
      if (!moved && overscroll === "auto") return;
      event.preventDefault();
    };

    thumb.addEventListener("pointerdown", onPointerDown, { signal });
    thumb.addEventListener("mousedown", onMouseDown, { signal });
    // React adds passive listeners, which can't keep the page in place.
    thumb.addEventListener("wheel", onWheel, { signal, passive: false });
    return () => controller.abort();
  }, [scrollerRef, horizontal]);

  return (
    <div
      aria-hidden
      {...scrollerThumb.jsx(variantProps)}
      {...rest}
      ref={mergedRef}
    />
  );
}
