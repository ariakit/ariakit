import * as ak from "@ariakit/react";
import { useMergeRefs } from "@ariakit/react-utils";
import { getWindow, isElement } from "@ariakit/utils";
import type { VariantProps } from "clava";
import { cx, splitProps } from "clava";
import * as React from "react";
import {
  createOptionalRender,
  createRender,
  isRenderable,
} from "../react-utils/create-render.react.ts";
import {
  scroller,
  scrollerContent,
  scrollerFrame,
  scrollerThumb,
} from "../styles/scroller.ts";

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

export interface ScrollerProps
  extends Omit<ak.RoleProps<"div">, "content">, VariantProps<typeof scroller> {
  /**
   * Custom frame element or props to render a `ScrollerFrame`. Only
   * `$scrollbar="overlay"` renders it. The frame has the place of the area on
   * the page, so put classes such as `flex-1` on it.
   */
  frame?: React.ReactElement | ScrollerFrameProps;
  /**
   * Custom content element or props to render a `ScrollerContent`. Only
   * `$scrollbar="overlay"` renders it. The children are in it, so put the
   * classes of their layout, such as `grid`, on it.
   */
  content?: React.ReactElement | ScrollerContentProps;
  /**
   * Custom element or props to render the vertical `ScrollerThumb`. Only
   * `$scrollbar="overlay"` renders it. Pass `false` when the area hides what
   * overflows in this direction.
   */
  verticalThumb?: React.ReactElement | ScrollerThumbProps | false;
  /**
   * Custom element or props to render the horizontal `ScrollerThumb`. Only
   * `$scrollbar="overlay"` renders it. It makes the content at least as wide as
   * its widest child. Pass `false` when the area scrolls only up and down. The
   * content then stays as wide as the area, so long text in it can truncate or
   * break, and an area in it can scroll sideways itself.
   */
  horizontalThumb?: React.ReactElement | ScrollerThumbProps | false;
}

/**
 * Renders an area that scrolls when its content doesn't fit. Give it a size,
 * such as with a class. The props go to the area. With `$scrollbar="overlay"`,
 * it also renders a frame around the area, a box around the children, and the
 * scrollbars over the content. `dir` then goes to the frame, so the area and
 * the scrollbars have the same direction.
 * @example
 * <Scroller className="h-48">
 *   <p>Project details</p>
 * </Scroller>
 * @example
 * // The picture reaches the edges of the area, and the scrollbar shows over it.
 * <Scroller
 *   $scrollbar="overlay"
 *   className="h-48"
 *   content={{ className: "grid gap-4" }}
 * >
 *   <img src="project.png" alt="The project" />
 *   <p>Project details</p>
 * </Scroller>
 */
export function Scroller({
  ref,
  children,
  dir,
  frame,
  content,
  verticalThumb = {},
  horizontalThumb = {},
  ...props
}: ScrollerProps) {
  const [variantProps, rest] = splitProps(props, scroller);
  const contentEl = createRender(ScrollerContent, content, {
    $fitContent: isRenderable(horizontalThumb),
  });
  // The scrollbars are beside the area, so all of them get the direction from
  // the frame.
  const frameEl = createRender(ScrollerFrame, frame, { dir });
  const scrollerRef = React.useRef<HTMLDivElement>(null);
  const mergedRef = useMergeRefs(ref, scrollerRef);
  const isOverlay = variantProps.$scrollbar === "overlay";
  const areaElement = (
    <ak.Role.div
      {...scroller.jsx({
        ...variantProps,
        className: cx("overflow-auto", variantProps.className),
      })}
      {...rest}
      // With "auto" on both, the frame would ignore the text of the area.
      dir={isOverlay ? undefined : dir}
      ref={mergedRef}
    >
      {isOverlay ? <ak.Role render={contentEl}>{children}</ak.Role> : children}
    </ak.Role.div>
  );
  if (!isOverlay) return areaElement;
  return (
    <ak.Role render={frameEl}>
      {areaElement}
      {createOptionalRender(ScrollerThumb, verticalThumb, { scrollerRef })}
      {createOptionalRender(ScrollerThumb, horizontalThumb, {
        scrollerRef,
        $orientation: "horizontal",
      })}
    </ak.Role>
  );
}

export interface ScrollerFrameProps
  extends ak.RoleProps<"div">, VariantProps<typeof scrollerFrame> {}

/**
 * Renders the box around the area and its scrollbars.
 * @example
 * <Scroller
 *   $scrollbar="overlay"
 *   className="size-full"
 *   frame={<ScrollerFrame className="min-h-0 flex-1" />}
 * >
 *   <p>Project details</p>
 * </Scroller>
 */
export function ScrollerFrame(props: ScrollerFrameProps) {
  const [variantProps, rest] = splitProps(props, scrollerFrame);
  return <ak.Role.div {...scrollerFrame.jsx(variantProps)} {...rest} />;
}

export interface ScrollerContentProps
  extends ak.RoleProps<"div">, VariantProps<typeof scrollerContent> {}

/**
 * Renders the box around the children of the area. Its size sets the length of
 * the scrollbars.
 * @example
 * <Scroller
 *   $scrollbar="overlay"
 *   className="h-48"
 *   content={<ScrollerContent className="grid gap-4" />}
 * >
 *   <p>Project details</p>
 *   <p>Project activity</p>
 * </Scroller>
 */
export function ScrollerContent(props: ScrollerContentProps) {
  const [variantProps, rest] = splitProps(props, scrollerContent);
  return <ak.Role.div {...scrollerContent.jsx(variantProps)} {...rest} />;
}

export interface ScrollerThumbProps
  extends React.ComponentProps<"div">, VariantProps<typeof scrollerThumb> {
  /**
   * The area that the thumb scrolls. `Scroller` passes it to its thumbs. Set it
   * on a thumb that you render without `Scroller`.
   */
  scrollerRef?: React.RefObject<HTMLElement | null>;
}

/**
 * Renders a scrollbar over the content. People can drag it, and the wheel works
 * over it. It's hidden from assistive technologies, which read the area itself.
 * @example
 * <Scroller
 *   $scrollbar="overlay"
 *   className="h-48"
 *   verticalThumb={<ScrollerThumb className="z-10" />}
 * >
 *   <p>Project details</p>
 * </Scroller>
 * @example
 * // An area that isn't a Scroller, such as a pre element.
 * <ScrollerFrame>
 *   <pre ref={ref} {...scroller.jsx({ $scrollbar: "overlay" })}>
 *     <code {...scrollerContent.jsx()}>{code}</code>
 *   </pre>
 *   <ScrollerThumb scrollerRef={ref} $orientation="horizontal" />
 * </ScrollerFrame>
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
  const [keyboardFocus, setKeyboardFocus] = React.useState(false);

  // The thumb shows while the focus is in the area, but only when it's from the
  // keyboard. CSS knows whether the focus is there, also after the focused
  // element is removed. It could also find out the rest with
  // :has(:focus-visible), but then Chrome restyles the content of the area each
  // time the focus moves.
  React.useEffect(() => {
    const frame = thumbRef.current?.parentElement;
    if (!frame) return;
    // An element with autoFocus has the focus before this effect runs.
    setKeyboardFocus(!!frame.querySelector(":focus-visible"));
    const controller = new AbortController();
    const { signal } = controller;
    const onFocusChange = ({ target }: Event) => {
      if (!isElement(target)) return;
      setKeyboardFocus(target.matches(":focus-visible"));
    };
    frame.addEventListener("focusin", onFocusChange, { signal });
    // After a click, the first key makes the focus visible in some browsers.
    frame.addEventListener("keydown", onFocusChange, { signal });
    return () => controller.abort();
  }, []);

  React.useEffect(() => {
    const thumb = thumbRef.current;
    if (!thumb) return;
    const controller = new AbortController();
    const { signal } = controller;

    const onPointerDown = (event: PointerEvent) => {
      const scroller = scrollerRef?.current;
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
      const scroller = scrollerRef?.current;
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
      data-keyboard-focus={keyboardFocus || undefined}
      {...scrollerThumb.jsx(variantProps)}
      {...rest}
      ref={mergedRef}
    />
  );
}
