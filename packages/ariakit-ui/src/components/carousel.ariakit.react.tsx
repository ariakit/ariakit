import * as ak from "@ariakit/react";
import { useEvent, useMergeRefs } from "@ariakit/react-utils";
import { getActiveElement, getWindow } from "@ariakit/utils";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import type { RecipeLike, VariantProps, VariantPropsWithRecipe } from "clava";
import { splitProps } from "clava";
import {
  Children,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import type * as React from "react";
import { createOptionalRender } from "../react-utils/create-render.react.ts";
import {
  carousel,
  carouselButton,
  carouselButtonArea,
  carouselFrame,
  carouselSlide,
  carouselTab,
  carouselTabList,
  carouselScroller,
  carouselScrollerBase,
} from "../styles/carousel.ts";
import { controlGroup } from "../styles/control.ts";
import { frame } from "../styles/frame.ts";
import type { ClearRange } from "../utils/carousel-clear.ts";
import {
  getClearOffset,
  getClearRange,
  getViewportClearOffset,
} from "../utils/carousel-clear.ts";
import { Button, ButtonSlot } from "./button.ariakit.react.tsx";
import type { ButtonProps } from "./button.ariakit.react.tsx";

type CarouselKind = "row" | "slides";
type CarouselSide = "start" | "end";

// Treat the last 2px as the end for both fades and buttons. Chromium can stop
// 1px short of the timeline's end.
const END_TOLERANCE = 2;

// Keep the target tab selected during a programmatic scroll to avoid flickering
// through intermediate slides.
const TARGET_TIMEOUT = 1200;

// Wait for scrolling to settle so screen readers announce only the final
// slides.
const STATUS_DELAY = 300;

function isRtl(element: HTMLElement) {
  return getWindow(element).getComputedStyle(element).direction === "rtl";
}

function getOffset(viewport: HTMLElement) {
  return Math.abs(viewport.scrollLeft);
}

function getMaxOffset(viewport: HTMLElement) {
  return Math.max(0, viewport.scrollWidth - viewport.clientWidth);
}

/**
 * The scroll position that aligns a slide with the start of the viewport,
 * within the scroll range.
 */
function getSlideScrollOffset(viewport: HTMLElement, slide: SlideItem) {
  const padding = getScrollPadding(viewport);
  const offset = getStartOffset(viewport, slide.element) - padding.start;
  return Math.min(Math.max(0, offset), getMaxOffset(viewport));
}

interface GetSnapOffsetParams {
  rect: DOMRect;
  clear: ClearRange;
  /** The computed `scroll-snap-align` of the item. */
  align: string;
  rtl: boolean;
}

/**
 * Returns how far a row scrolls so that an item that snaps lies at its own snap
 * position, with the edge that it snaps to on the clear range. A scroll to the
 * nearest edge could stop closer to the snap position where the row is, and the
 * row would snap back. An item that doesn't snap takes the nearest edge.
 */
function getSnapOffset({ rect, clear, align, rtl }: GetSnapOffsetParams) {
  // The inline value comes last, as in "none start".
  const inline = align.split(" ").at(-1);
  if (inline === "center") {
    return rect.left + rect.width / 2 - (clear.left + clear.right) / 2;
  }
  if (inline !== "start" && inline !== "end") {
    return getClearOffset(rect, clear);
  }
  const alignsLeft = (inline === "start") !== rtl;
  if (alignsLeft) {
    return rect.left - clear.left;
  }
  return rect.right - clear.right;
}

function getScrollPadding(viewport: HTMLElement) {
  const style = getWindow(viewport).getComputedStyle(viewport);
  return {
    start: Number.parseFloat(style.scrollPaddingInlineStart) || 0,
    end: Number.parseFloat(style.scrollPaddingInlineEnd) || 0,
  };
}

/**
 * The distance from the start of the scrollable content to the start of an
 * element, in the writing direction.
 */
function getStartOffset(viewport: HTMLElement, element: Element) {
  const viewportRect = viewport.getBoundingClientRect();
  const rect = element.getBoundingClientRect();
  const offset = getOffset(viewport);
  if (isRtl(viewport)) return viewportRect.right - rect.right + offset;
  return rect.left - viewportRect.left + offset;
}

function scrollToOffset(
  viewport: HTMLElement,
  offset: number,
  instant = false,
) {
  const target = Math.min(Math.max(0, offset), getMaxOffset(viewport));
  const reducedMotion = getWindow(viewport).matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  viewport.scrollTo({
    left: isRtl(viewport) ? -target : target,
    behavior: instant || reducedMotion ? "instant" : "smooth",
  });
}

/**
 * Finds where one step of a row button scrolls to, for the `$step` that the
 * viewport publishes through custom properties.
 */
function getRowStepTarget(viewport: HTMLElement, side: CarouselSide) {
  const offset = getOffset(viewport);
  const padding = getScrollPadding(viewport);
  const direction = side === "end" ? 1 : -1;
  const style = getWindow(viewport).getComputedStyle(viewport);
  const step = style.getPropertyValue("--carousel-step").trim();
  if (step === "item") {
    // Align items to the visible start. Skip steps shorter than the scroll
    // padding to avoid moving just a few pixels.
    const minStep = Math.max(1, padding.start);
    const targets = Array.from(
      viewport.children,
      (child) => getStartOffset(viewport, child) - padding.start,
    );
    const next =
      side === "end"
        ? targets.find((target) => target >= offset + minStep)
        : targets.reverse().find((target) => target <= offset - minStep);
    if (next == null) return side === "end" ? getMaxOffset(viewport) : 0;
    return next;
  }
  const visibleWidth = viewport.clientWidth - padding.start - padding.end;
  // A narrow row still moves by half its width, so the fades and the buttons
  // never leave a step too short to be useful.
  const distance = Math.max(visibleWidth, viewport.clientWidth / 2);
  return offset + direction * distance;
}

/**
 * Finds where a row button scrolls to. A step that would leave less than the
 * scroll padding, which the fade and the button cover, goes on to the end, so
 * the last press doesn't move the row by just a few pixels.
 */
function getRowTarget(viewport: HTMLElement, side: CarouselSide) {
  const target = getRowStepTarget(viewport, side);
  const padding = getScrollPadding(viewport);
  if (side === "start") return target < padding.start ? 0 : target;
  const max = getMaxOffset(viewport);
  return max - target < padding.end ? max : target;
}

interface SlideItem {
  id: string;
  element: HTMLElement;
}

/**
 * The slide whose start matches the scroll position. With several slides per
 * view, the last slides all scroll to the end of the row, so the end shows
 * `pickedId` when it's one of them. Otherwise, it shows the last slide, or the
 * first one in a row that doesn't overflow.
 */
function getCurrentSlide(
  viewport: HTMLElement,
  slides: SlideItem[],
  pickedId?: string,
) {
  if (!slides.length) return;
  const offset = getOffset(viewport);
  const padding = getScrollPadding(viewport);
  const getStart = (slide: SlideItem) =>
    getStartOffset(viewport, slide.element) - padding.start;
  const max = getMaxOffset(viewport);
  if (max - offset <= END_TOLERANCE) {
    const picked = slides.find((slide) => slide.id === pickedId);
    if (picked && max - getStart(picked) <= END_TOLERANCE) return picked;
    // A row that doesn't overflow is at both ends.
    if (offset <= END_TOLERANCE) return slides[0];
    return slides.at(-1);
  }
  if (offset <= END_TOLERANCE) return slides[0];
  let current = slides[0];
  let currentDistance = Number.POSITIVE_INFINITY;
  for (const slide of slides) {
    const distance = Math.abs(getStart(slide) - offset);
    if (distance >= currentDistance) continue;
    current = slide;
    currentDistance = distance;
  }
  return current;
}

/** The text that tells screen readers which slides show. */
function getSlideStatus(viewport: HTMLElement, slides: SlideItem[]) {
  const viewportRect = viewport.getBoundingClientRect();
  const shown: number[] = [];
  slides.forEach((slide, index) => {
    const rect = slide.element.getBoundingClientRect();
    const visible =
      Math.min(rect.right, viewportRect.right) -
      Math.max(rect.left, viewportRect.left);
    if (visible > rect.width / 2) {
      shown.push(index + 1);
    }
  });
  const first = shown[0];
  const last = shown.at(-1);
  if (first == null || last == null) return "";
  if (first === last) return `Showing slide ${first} of ${slides.length}`;
  return `Showing slides ${first} to ${last} of ${slides.length}`;
}

function getSlideItems(
  renderedItems?: ak.CollectionStoreState["renderedItems"],
) {
  if (!renderedItems) return [];
  const items: SlideItem[] = [];
  for (const item of renderedItems) {
    if (!item.element) continue;
    items.push({ id: item.id, element: item.element });
  }
  return items;
}

function getSideButton(viewport: HTMLElement, side: CarouselSide) {
  const parent = viewport.parentElement;
  if (!parent) return null;
  return parent.querySelector<HTMLElement>(
    `:scope > * > [data-carousel-button="${side}"]`,
  );
}

interface UseCarouselParams {
  kind: CarouselKind;
  /** The slides of a carousel with `kind: "slides"`, in DOM order. */
  collection?: ak.CollectionStore;
  /** The id of the slide at the start of the row. */
  selectedId?: string;
  /** The id of the slide to show first, when `selectedId` is uncontrolled. */
  defaultSelectedId?: string;
  /** Called with the id of the slide at the start of the row. */
  setSelectedId?: (selectedId: string) => void;
}

/**
 * Tracks the scroll state of a carousel viewport and scrolls it. Script keeps
 * the states that CSS can't: `aria-disabled` on the buttons, the selected slide
 * tab, and the slide position text.
 */
function useCarousel({
  kind,
  collection,
  selectedId: selectedIdProp,
  defaultSelectedId,
  setSelectedId: setSelectedIdProp,
}: UseCarouselParams) {
  const [viewport, setViewport] = useState<HTMLElement | null>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  // When overflow disappears, browsers can freeze animations on the inactive
  // scroll timeline. Let CSS reset the buttons and fades.
  const [fits, setFits] = useState(false);
  const [rtl, setRtl] = useState(false);
  const [internalSelectedId, setInternalSelectedId] =
    useState(defaultSelectedId);
  const selectedId = selectedIdProp ?? internalSelectedId;
  const [status, setStatus] = useState("");
  const onSelectedIdChange = useEvent(setSelectedIdProp);
  // Avoid scrolling again when a controlled value echoes the reported
  // selection.
  const reportedIdRef = useRef(selectedId);
  // A slide to go to once its element registers, such as the first one.
  const pendingIdRef = useRef(selectedId);
  const targetRef = useRef<string>(undefined);
  const targetTimerRef = useRef(0);
  // At the end, several slides can share a scroll position. Keep the requested
  // slide selected even after its target times out, until we scroll away.
  const pickedIdRef = useRef<string>(undefined);
  // Keep the status quiet until a scroll, button press or tab selection.
  const movedRef = useRef(false);
  const updateRef = useRef<() => void>(undefined);
  const placePendingRef = useRef<() => void>(undefined);
  // Added or removed slides change the selection without a scroll or a resize,
  // so the effect below runs again with them.
  const renderedItems = ak.useStoreState(collection, "renderedItems");

  useEffect(() => {
    if (!viewport) return;
    // The viewport can be in another document, such as an iframe.
    const win = getWindow(viewport);
    let frame = 0;
    let statusTimer = 0;
    // Announce only a changed set of visible slides after movement. Initial
    // placement and resizes that snap back stay quiet.
    let shownStatus = "";
    // Transfer focus only on reaching an end. A button focused later with Tab
    // must keep focus on subsequent updates.
    let wasAtStart = false;
    let wasAtEnd = false;
    // The slide where the viewport rests, and the width that it rests at.
    let restingId: string | undefined;
    let restingWidth = 0;
    let windowResized = false;

    const moveFocusFromEnd = (side: CarouselSide) => {
      const button = getSideButton(viewport, side);
      if (!button) return;
      if (getActiveElement(button) !== button) return;
      const other = getSideButton(viewport, side === "start" ? "end" : "start");
      other?.focus();
    };

    // A resize can clamp the scroll position and leave the viewport at another
    // slide: WebKit snaps to the last one after a large shrink, and Chrome
    // doesn't snap back when the window shrinks and grows between two frames.
    const restoreRestingSlide = () => {
      const width = viewport.clientWidth;
      if (!width) return;
      const resized = windowResized || width !== restingWidth;
      windowResized = false;
      restingWidth = width;
      if (!resized || !restingId) return;
      if (targetRef.current || pendingIdRef.current) return;
      const slide = getSlideItems(renderedItems).find(
        (item) => item.id === restingId,
      );
      if (!slide) return;
      // Other slides can share its new position at the end of the row.
      pickedIdRef.current = restingId;
      scrollToOffset(viewport, getSlideScrollOffset(viewport, slide), true);
    };

    const update = () => {
      // A hidden viewport has no measurable box. Preserve its state until it
      // appears.
      if (!viewport.clientWidth) return;
      // Before the scroll position of a resize reads as a selection.
      restoreRestingSlide();
      const offset = getOffset(viewport);
      const max = getMaxOffset(viewport);
      const nextAtStart = offset <= END_TOLERANCE;
      const nextAtEnd = max - offset <= END_TOLERANCE;
      setAtStart(nextAtStart);
      setAtEnd(nextAtEnd);
      // Firefox keeps the timeline inactive while the content overflows by less
      // than a pixel, which the rounded sizes report as 1px.
      setFits(max <= 1);
      setRtl(isRtl(viewport));
      // Row buttons hide at their end, so a focused one hands focus to the
      // other button as the row gets there.
      const reachedStart = nextAtStart && !wasAtStart;
      const reachedEnd = nextAtEnd && !wasAtEnd;
      wasAtStart = nextAtStart;
      wasAtEnd = nextAtEnd;
      if (kind === "row") {
        if (reachedStart) moveFocusFromEnd("start");
        if (reachedEnd) moveFocusFromEnd("end");
        return;
      }
      const slides = getSlideItems(renderedItems);
      if (!nextAtEnd && !targetRef.current) {
        pickedIdRef.current = undefined;
      }
      const current = getCurrentSlide(viewport, slides, pickedIdRef.current);
      const target = targetRef.current;
      const targetSlide = slides.find((slide) => slide.id === target);
      // Keep the target until scrolling reaches its position, even once it's
      // the closest slide. Otherwise a second press can target the same slide.
      const reached =
        !!targetSlide &&
        Math.abs(getSlideScrollOffset(viewport, targetSlide) - offset) <=
          END_TOLERANCE;
      if (target && (reached || !targetSlide)) {
        targetRef.current = undefined;
      }
      const resting =
        !!current &&
        !targetRef.current &&
        !pendingIdRef.current &&
        Math.abs(getSlideScrollOffset(viewport, current) - offset) <=
          END_TOLERANCE;
      restingId = resting ? current.id : undefined;
      const nextId = pendingIdRef.current ?? targetRef.current ?? current?.id;
      if (nextId && nextId !== reportedIdRef.current) {
        reportedIdRef.current = nextId;
        setInternalSelectedId(nextId);
        onSelectedIdChange(nextId);
      }
      if (!movedRef.current) {
        shownStatus = getSlideStatus(viewport, slides);
        return;
      }
      clearTimeout(statusTimer);
      statusTimer = window.setTimeout(() => {
        if (!viewport.clientWidth) return;
        const text = getSlideStatus(viewport, slides);
        if (text === shownStatus) return;
        shownStatus = text;
        setStatus(text);
      }, STATUS_DELAY);
    };

    const schedule = () => {
      win.cancelAnimationFrame(frame);
      frame = win.requestAnimationFrame(update);
    };

    const onScroll = () => {
      movedRef.current = true;
      schedule();
    };

    // The resize observer misses a window that shrinks and grows between two
    // frames, such as when Chrome captures a full page.
    const onWindowResize = () => {
      windowResized = true;
      schedule();
    };

    // Native focus scrolling can leave controls under fades or buttons. Avoid
    // moving a target between press and click, even for text fields that match
    // :focus-visible. A tap sends mousedown after release but before focus.
    let pressing = false;
    let pressTimer = 0;
    // Focus follows mousedown before the timer runs. Drags and context menus
    // may never send mouseup.
    const onMouseDown = () => {
      pressing = true;
      clearTimeout(pressTimer);
      pressTimer = window.setTimeout(() => {
        pressing = false;
      });
    };
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof win.Element)) return;
      // Firefox can focus the viewport itself, which holds every item.
      if (target === viewport) return;
      if (pressing) return;
      if (!target.matches(":focus-visible")) return;
      const style = win.getComputedStyle(viewport);
      const clear = getClearRange(viewport);
      const fits = (element: Element) =>
        element.getBoundingClientRect().width <= clear.right - clear.left;
      const snapItem =
        style.scrollSnapType !== "none"
          ? Array.from(viewport.children).find((child) =>
              child.contains(target),
            )
          : undefined;
      // Scroll the snap item to avoid snapping back. If it can't fit between
      // the fades, reveal the focused control itself, centering it if needed.
      const snaps = snapItem != null && fits(snapItem);
      const item = snaps ? snapItem : target;
      const getItemOffset = () =>
        getViewportClearOffset(viewport, item.getBoundingClientRect());
      const offset = getItemOffset();
      if (!offset) return;
      // scrollIntoView can move the page and miss the center in Chrome and
      // Firefox when padding fills the row. Scroll instantly to measure the
      // result. Absolute positions snap to the closest item instead of the
      // next.
      viewport.scrollTo({
        left: viewport.scrollLeft + offset,
        behavior: "instant",
      });
      if (!snaps) return;
      // If nearest-edge alignment snapped back to the previous item, target the
      // item's own snap position.
      if (!getItemOffset()) return;
      const snapOffset = getSnapOffset({
        rect: item.getBoundingClientRect(),
        clear,
        align: win.getComputedStyle(item).scrollSnapAlign,
        rtl: style.direction === "rtl",
      });
      viewport.scrollTo({
        left: viewport.scrollLeft + snapOffset,
        behavior: "instant",
      });
    };

    updateRef.current = update;
    update();
    viewport.addEventListener("scroll", onScroll, { passive: true });
    viewport.addEventListener("focusin", onFocusIn);
    viewport.addEventListener("mousedown", onMouseDown, true);
    if (kind === "slides") {
      win.addEventListener("resize", onWindowResize);
    }
    // Fonts and images can resize items without resizing the viewport.
    const resizeObserver = new win.ResizeObserver(() => {
      // A slide that waited for a hidden viewport takes its place here, after
      // layout and before the browser paints the first slide.
      placePendingRef.current?.();
      restoreRestingSlide();
      schedule();
    });
    const observeItems = () => {
      resizeObserver.disconnect();
      resizeObserver.observe(viewport);
      for (const item of viewport.children) {
        resizeObserver.observe(item);
      }
    };
    observeItems();
    // Added or removed items change the scroll width without a resize.
    const mutationObserver = new win.MutationObserver((records) => {
      if (records.some((record) => record.target === viewport)) {
        observeItems();
      }
      schedule();
    });
    mutationObserver.observe(viewport, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    // A class or style on the viewport, such as a wider $gap, can change the
    // scroll width while no box resizes.
    const attributeObserver = new win.MutationObserver(schedule);
    attributeObserver.observe(viewport, {
      attributes: true,
      attributeFilter: ["class", "style"],
    });
    return () => {
      win.cancelAnimationFrame(frame);
      clearTimeout(statusTimer);
      clearTimeout(pressTimer);
      viewport.removeEventListener("scroll", onScroll);
      viewport.removeEventListener("focusin", onFocusIn);
      viewport.removeEventListener("mousedown", onMouseDown, true);
      win.removeEventListener("resize", onWindowResize);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      attributeObserver.disconnect();
      updateRef.current = undefined;
    };
  }, [viewport, kind, renderedItems, onSelectedIdChange]);

  const goToSlide = useCallback(
    (id: string, instant = false) => {
      if (!viewport) return false;
      // A hidden viewport has no positions, so the slide waits until it shows.
      if (!viewport.clientWidth) return false;
      const slide = getSlideItems(renderedItems).find((item) => item.id === id);
      if (!slide) return false;
      targetRef.current = id;
      pickedIdRef.current = id;
      // Instant moves place pending slides. Other moves can also finish before
      // the scroll event under reduced motion.
      if (!instant) {
        movedRef.current = true;
      }
      clearTimeout(targetTimerRef.current);
      targetTimerRef.current = window.setTimeout(() => {
        targetRef.current = undefined;
        updateRef.current?.();
      }, TARGET_TIMEOUT);
      scrollToOffset(viewport, getSlideScrollOffset(viewport, slide), instant);
      updateRef.current?.();
      return true;
    },
    [viewport, renderedItems],
  );

  const scrollToSlide = useCallback(
    (id: string) => {
      goToSlide(id);
    },
    [goToSlide],
  );

  // Show the initial slide without a scroll animation. If the viewport is
  // hidden, the resize observer tries again when it appears.
  useEffect(() => {
    const placePending = () => {
      const id = pendingIdRef.current;
      if (!id) return;
      const instant = !reportedIdRef.current || id === reportedIdRef.current;
      if (!goToSlide(id, instant)) return;
      pendingIdRef.current = undefined;
    };
    placePendingRef.current = placePending;
    placePending();
  }, [goToSlide]);

  // A controlled selection that the carousel didn't report scrolls to it.
  useEffect(() => {
    if (!selectedIdProp) return;
    if (selectedIdProp === reportedIdRef.current) return;
    reportedIdRef.current = selectedIdProp;
    pendingIdRef.current = selectedIdProp;
    if (!goToSlide(selectedIdProp)) return;
    pendingIdRef.current = undefined;
  }, [selectedIdProp, goToSlide]);

  const scrollToward = useCallback(
    (side: CarouselSide) => {
      if (!viewport) return;
      if (kind === "row") {
        scrollToOffset(viewport, getRowTarget(viewport, side));
        return;
      }
      // WebKit ignores mandatory snapping on smooth relative scrolls. Step from
      // the pending destination or current position, skipping slides that share
      // a position at the end.
      const slides = getSlideItems(renderedItems);
      const getSlideOffset = (slide: SlideItem) =>
        getSlideScrollOffset(viewport, slide);
      const target = slides.find((slide) => slide.id === targetRef.current);
      const from = target ? getSlideOffset(target) : getOffset(viewport);
      const next =
        side === "end"
          ? slides.find((slide) => getSlideOffset(slide) > from + END_TOLERANCE)
          : slides
              .reverse()
              .find((slide) => getSlideOffset(slide) < from - END_TOLERANCE);
      if (!next) return;
      scrollToSlide(next.id);
    },
    [viewport, kind, renderedItems, scrollToSlide],
  );

  useEffect(() => {
    return () => clearTimeout(targetTimerRef.current);
  }, []);

  return {
    viewport,
    setViewport,
    atStart,
    atEnd,
    fits,
    rtl,
    selectedId,
    status,
    scrollToward,
    scrollToSlide,
  };
}

type CarouselState = ReturnType<typeof useCarousel>;

interface CarouselButtonLabels {
  start: string;
  end: string;
}

interface GetCarouselButtonPropsParams {
  state: Pick<CarouselState, "atStart" | "atEnd" | "scrollToward">;
  side: CarouselSide;
  labels: CarouselButtonLabels;
  controls?: string;
}

/**
 * Returns the default props of a previous or next button. The buttons go before
 * and after the viewport, so the Tab order follows the reading order.
 */
function getCarouselButtonProps({
  state,
  side,
  labels,
  controls,
}: GetCarouselButtonPropsParams) {
  const disabled = side === "start" ? state.atStart : state.atEnd;
  // Script finds the buttons beside the viewport through this attribute.
  const dataProps = { "data-carousel-button": side };
  return {
    ...dataProps,
    $side: side,
    "aria-label": labels[side],
    "aria-controls": controls,
    disabled,
    accessibleWhenDisabled: true,
    // A pointer press keeps focus where it was, such as on the selected tab.
    onMouseDown: (event: React.MouseEvent) => event.preventDefault(),
    onClick: () => state.scrollToward(side),
  };
}

/**
 * Scrolls the viewport with a wheel or a trackpad over an element beside it,
 * such as a button, which would scroll the page instead. A mostly vertical
 * swipe still scrolls the page, as it does over the viewport.
 */
function useWheelScroll(
  element: HTMLElement | null,
  viewport?: HTMLElement | null,
) {
  useEffect(() => {
    if (!element) return;
    if (!viewport) return;
    const onWheel = (event: WheelEvent) => {
      if (event.defaultPrevented) return;
      // Let the browser handle noncancelable events, such as a late swipe
      // event, to avoid scrolling twice.
      if (!event.cancelable) return;
      // Firefox reports lines when a script reads deltaMode before the deltas,
      // so the deltas come first.
      const { deltaX, deltaY } = event;
      if (Math.abs(deltaX) <= Math.abs(deltaY)) return;
      if (event.deltaMode !== event.DOM_DELTA_PIXEL) return;
      // A script scroll snaps after each step, so a viewport that snaps, such
      // as one of slides, would stay where it was.
      const style = getWindow(viewport).getComputedStyle(viewport);
      if (style.scrollSnapType !== "none") return;
      event.preventDefault();
      viewport.scrollBy({ left: deltaX, behavior: "instant" });
    };
    // A passive listener can't stop the page from scrolling.
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [element, viewport]);
}

/** A previous or next button, as `true`, an element, or props. */
export type CarouselButtonRender =
  | boolean
  | React.ReactElement
  | CarouselButtonProps;

interface CarouselContextValue {
  kind: CarouselKind;
  showButtons: boolean;
  previousButton: CarouselButtonRender;
  nextButton: CarouselButtonRender;
  collection: ak.CollectionStore;
  state: CarouselState;
}

const CarouselContext = createContext<CarouselContextValue | null>(null);

function useCarouselContext(name: string) {
  const context = useContext(CarouselContext);
  if (!context) {
    throw new Error(`${name} must be rendered inside a Carousel component.`);
  }
  return context;
}

const ROW_LABELS: CarouselButtonLabels = {
  start: "Scroll backward",
  end: "Scroll forward",
};

const SLIDE_LABELS: CarouselButtonLabels = {
  start: "Previous slide",
  end: "Next slide",
};

export type CarouselProps<
  R extends RecipeLike<typeof carousel, R> = typeof carousel,
> = ak.RoleProps &
  VariantPropsWithRecipe<typeof carousel, R> & {
    /**
     * The style recipe applied in place of `carousel`, such as one for a tab
     * strip. It must supply every `carousel` variant.
     */
    recipe?: R;
    /**
     * Renders the previous and next buttons beside the viewport. Defaults to
     * `true`.
     */
    buttons?: boolean;
    /**
     * The previous button, as `true`, an element, or `CarouselButton` props.
     * `false` omits it. Defaults to a button named "Previous slide", or "Scroll
     * backward" with `$kind="row"`.
     */
    previousButton?: CarouselButtonRender;
    /**
     * The next button, as `true`, an element, or `CarouselButton` props.
     * `false` omits it. Defaults to a button named "Next slide", or "Scroll
     * forward" with `$kind="row"`.
     */
    nextButton?: CarouselButtonRender;
    /**
     * The `id` of the `CarouselSlide` at the start of the row, which the slide
     * tabs select. With several slides per view, the last slides all show at
     * the end of the row, where it's the slide that a slide tab or a button
     * picked, the slide selected before a resize, or the last slide. Setting it
     * scrolls to that slide. Use it with `setSelectedId` to follow the carousel
     * from outside, such as to color other parts after the slide that shows.
     */
    selectedId?: string;
    /**
     * The `id` of the `CarouselSlide` to show first, when `selectedId` is not
     * set. The carousel scrolls there at once when script runs, or, when it
     * mounts hidden, once it shows. Until script runs, server-rendered HTML
     * shows the first slide.
     */
    defaultSelectedId?: string;
    /**
     * Called with the `id` of the `CarouselSlide` at the start of the row,
     * after a scroll, a button, or a slide tab changes it.
     */
    setSelectedId?: (selectedId: string) => void;
  };

/**
 * Renders a horizontal carousel around a `CarouselScroller`. Without `$kind`,
 * it's a classic carousel of `CarouselSlide` elements: a region that screen
 * readers announce as a carousel, with buttons on every device and slide
 * position text. With `$kind="row"`, it adds no semantics, and its buttons show
 * only with a fine pointer, for chips, thumbnails, and cards that scroll
 * freely.
 * @example
 * <Carousel aria-label="Featured projects">
 *   <CarouselScroller>
 *     <CarouselSlide>Dashboard</CarouselSlide>
 *     <CarouselSlide>Mobile app</CarouselSlide>
 *   </CarouselScroller>
 *   <CarouselTabList>
 *     <CarouselTab />
 *     <CarouselTab />
 *   </CarouselTabList>
 * </Carousel>
 * @example
 * <Carousel $kind="row">
 *   <CarouselScroller aria-label="Filters" render={<div role="toolbar" />}>
 *     <Button>Recent</Button>
 *     <Button>Popular</Button>
 *   </CarouselScroller>
 * </Carousel>
 * @example
 * const [selectedId, setSelectedId] = useState("dashboard");
 * <Carousel
 *   aria-label="Featured projects"
 *   selectedId={selectedId}
 *   setSelectedId={setSelectedId}
 * >
 *   <CarouselScroller>
 *     <CarouselSlide id="dashboard">Dashboard</CarouselSlide>
 *     <CarouselSlide id="mobile-app">Mobile app</CarouselSlide>
 *   </CarouselScroller>
 * </Carousel>
 */
export function Carousel<
  R extends RecipeLike<typeof carousel, R> = typeof carousel,
>({
  recipe,
  buttons = true,
  previousButton = true,
  nextButton = true,
  selectedId,
  defaultSelectedId,
  setSelectedId,
  children,
  ...props
}: CarouselProps<R>) {
  const styles = recipe ?? carousel;
  const [variantProps, rest] = splitProps(props, styles);
  // The style recipe resolves the kind, including the default of an extender.
  const kind = styles.getVariants(variantProps).$kind ?? "slides";
  const collection = ak.useCollectionStore();
  const state = useCarousel({
    kind,
    collection,
    selectedId,
    defaultSelectedId,
    setSelectedId,
  });
  const slides = kind === "slides";
  const context: CarouselContextValue = {
    kind,
    showButtons: buttons,
    previousButton,
    nextButton,
    collection,
    state,
  };
  return (
    <CarouselContext.Provider value={context}>
      <ak.Role
        role={slides ? "region" : undefined}
        aria-roledescription={slides ? "carousel" : undefined}
        {...styles.jsx(variantProps)}
        {...rest}
        data-carousel-fits={state.fits || undefined}
      >
        {children}
        {slides && (
          <div className="sr-only" aria-live="polite" aria-atomic>
            {state.status}
          </div>
        )}
      </ak.Role>
    </CarouselContext.Provider>
  );
}

export type CarouselScrollerProps<
  R extends RecipeLike<typeof carouselScrollerBase, R> =
    typeof carouselScroller,
> = ak.RoleProps &
  VariantProps<R> & {
    /**
     * The style recipe applied in place of `carouselScroller`, such as one for
     * a tab strip. It must supply the `$fade` and `$step` variants. The kind of
     * the `Carousel` sets only the defaults of `carouselScroller`.
     */
    recipe?: R;
    /**
     * Replaces the `buttons` prop of the `Carousel`, for a viewport that knows
     * its buttons better than the root around it, such as a tab list in a row
     * of other controls.
     */
    buttons?: boolean;
    /** Replaces the `previousButton` prop of the `Carousel`. */
    previousButton?: CarouselButtonRender;
    /** Replaces the `nextButton` prop of the `Carousel`. */
    nextButton?: CarouselButtonRender;
  };

/**
 * Renders the part of a `Carousel` that scrolls, with the previous and next
 * buttons before and after it. It takes the kind of its `Carousel`. Give a row
 * of plain content a name and a role, such as `toolbar` for a row of buttons.
 * When nothing in it takes focus, such as slides with only photos, browsers can
 * make the scroller itself a Tab stop, so give it a name and the `group` role.
 * @example
 * <Carousel $kind="row">
 *   <CarouselScroller aria-label="Filters" render={<div role="toolbar" />}>
 *     <Button>Recent</Button>
 *     <Button>Popular</Button>
 *   </CarouselScroller>
 * </Carousel>
 */
export function CarouselScroller<
  R extends RecipeLike<typeof carouselScrollerBase, R> =
    typeof carouselScroller,
>({
  recipe,
  ref,
  buttons,
  previousButton,
  nextButton,
  ...props
}: CarouselScrollerProps<R>) {
  const context = useCarouselContext("CarouselScroller");
  const showButtons = buttons ?? context.showButtons;
  const previousRender = previousButton ?? context.previousButton;
  const nextRender = nextButton ?? context.nextButton;
  const styles = recipe ?? carouselScroller;
  const [variantProps, rest] = splitProps(props, styles);
  const defaultId = useId();
  const id = props.id ?? defaultId;
  const mergedRef = useMergeRefs(ref, context.state.setViewport);
  const slides = context.kind === "slides";
  const getButtonProps = (side: "start" | "end") =>
    getCarouselButtonProps({
      state: context.state,
      side,
      labels: slides ? SLIDE_LABELS : ROW_LABELS,
      controls: slides ? id : undefined,
    });
  const previous =
    showButtons &&
    createOptionalRender(
      CarouselButton,
      previousRender === true ? {} : previousRender,
      getButtonProps("start"),
    );
  const next =
    showButtons &&
    createOptionalRender(
      CarouselButton,
      nextRender === true ? {} : nextRender,
      getButtonProps("end"),
    );
  return (
    <>
      {previous}
      <ak.Role
        ref={mergedRef}
        {...(recipe
          ? styles.jsx(variantProps)
          : carouselScroller.jsx({ $kind: context.kind, ...variantProps }))}
        {...rest}
        id={id}
      />
      {next}
    </>
  );
}

export type CarouselFrameProps<
  R extends RecipeLike<typeof controlGroup, R> = typeof controlGroup,
> = ak.RoleProps &
  VariantPropsWithRecipe<typeof controlGroup, R> & {
    /**
     * The style recipe of the frame, applied in place of `controlGroup`. It
     * must supply every `controlGroup` variant.
     */
    recipe?: R;
    /**
     * Renders scroll buttons before and after the frame, outside it. They show
     * with a fine pointer while the frame can scroll toward their side.
     * Defaults to `true`.
     */
    buttons?: boolean;
    /**
     * The button before the frame, as `true`, an element, or `CarouselButton`
     * props. `false` omits it. Defaults to a button named "Scroll backward".
     */
    previousButton?: CarouselButtonRender;
    /**
     * The button after the frame, as `true`, an element, or `CarouselButton`
     * props. `false` omits it. Defaults to a button named "Scroll forward".
     */
    nextButton?: CarouselButtonRender;
  };

/**
 * Renders a frame, such as a segmented group, as the viewport of a carousel
 * row. The frame scrolls sideways when it doesn't fit, fades its items at each
 * end while more items lie that way, and shows buttons that scroll it with a
 * fine pointer. The carousel root holds the frame and the buttons, and paints
 * the surface of the frame, so the fades don't fade it. The root takes
 * `className` and `style`, and the frame takes the other props, `dir` and
 * `hidden` included, which the root takes too.
 * @example
 * <CarouselFrame
 *   recipe={buttonGroup}
 *   $kind="segmented"
 *   aria-label="View"
 *   render={<ak.Group />}
 * >
 *   <Button $kind="segmented">List</Button>
 *   <Button $kind="segmented">Grid</Button>
 * </CarouselFrame>
 */
export function CarouselFrame<
  R extends RecipeLike<typeof controlGroup, R> = typeof controlGroup,
>({
  recipe,
  buttons,
  previousButton,
  nextButton,
  className,
  style,
  ...props
}: CarouselFrameProps<R>) {
  const styles = recipe ?? controlGroup;
  const [variantProps, rest] = splitProps(props, styles);
  // The style recipe resolves the frame, including the defaults of its kind.
  const variants = styles.getVariants(variantProps);
  // The root paints the surface of the frame. The gap is between the items, not
  // the parts of the carousel.
  const [surfaceProps] = splitProps({ ...variants, $gap: undefined }, frame);
  return (
    <Carousel
      recipe={carouselFrame}
      {...surfaceProps}
      $size={variants.$size}
      $layout={variants.$layout}
      buttons={buttons}
      previousButton={previousButton}
      nextButton={nextButton}
      dir={props.dir}
      // The root holds the buttons, so it hides with the frame.
      hidden={props.hidden}
      className={className}
      style={style}
    >
      <CarouselScroller
        recipe={carouselScrollerBase}
        $fade
        {...styles.jsx(variantProps)}
        {...rest}
      />
    </Carousel>
  );
}

export interface CarouselSlideProps
  extends ak.CollectionItemProps, VariantProps<typeof carouselSlide> {}

/**
 * Renders a slide in a `CarouselScroller`. In a classic carousel, screen
 * readers announce it as a slide named by its position, such as "2 of 5".
 * @example
 * <Carousel aria-label="Featured projects">
 *   <CarouselScroller>
 *     <CarouselSlide>Dashboard</CarouselSlide>
 *     <CarouselSlide>Mobile app</CarouselSlide>
 *   </CarouselScroller>
 * </Carousel>
 */
export function CarouselSlide(props: CarouselSlideProps) {
  const context = useCarouselContext("CarouselSlide");
  const [variantProps, rest] = splitProps(props, carouselSlide);
  const defaultId = useId();
  const id = rest.id ?? defaultId;
  const position = ak.useStoreState(context.collection, (state) => {
    const index = state.renderedItems.findIndex((item) => item.id === id);
    if (index < 0) return;
    return `${index + 1} of ${state.renderedItems.length}`;
  });
  const slides = context.kind === "slides";
  return (
    <ak.CollectionItem
      store={context.collection}
      role={slides ? "group" : undefined}
      aria-roledescription={slides ? "slide" : undefined}
      aria-label={slides ? position : undefined}
      {...carouselSlide.jsx(variantProps)}
      {...rest}
      id={id}
    />
  );
}

export interface CarouselTabListProps
  extends ak.TabListProps, VariantProps<typeof carouselTabList> {}

interface CarouselTabContextValue {
  id: string;
  index: number;
}

const CarouselTabContext = createContext<CarouselTabContextValue | null>(null);

function getTabId(baseId: string, index: number) {
  return `${baseId}-${index}`;
}

/**
 * Renders a tab list below the viewport, with a `CarouselTab` for each
 * `CarouselSlide`. Each tab picks the slide at its position, and the selected
 * tab follows the scroll position. Each child element is one tab. The tabs
 * render on the server, where the first one is selected.
 * @example
 * <Carousel aria-label="Featured projects">
 *   <CarouselScroller>
 *     {projects.map((project) => (
 *       <CarouselSlide key={project.id}>{project.title}</CarouselSlide>
 *     ))}
 *   </CarouselScroller>
 *   <CarouselTabList>
 *     {projects.map((project) => (
 *       <CarouselTab key={project.id} />
 *     ))}
 *   </CarouselTabList>
 * </Carousel>
 */
export function CarouselTabList({ children, ...props }: CarouselTabListProps) {
  const context = useCarouselContext("CarouselTabList");
  const [variantProps, rest] = splitProps(props, carouselTabList);
  const { state, collection } = context;
  const slides = ak.useStoreState(collection, "renderedItems");
  const defaultId = useId();
  const baseId = rest.id ?? defaultId;
  // Pair tabs and slides by position so selection can render on the server
  // before slides register.
  const tabs = Children.toArray(children).filter(isValidElement);
  const selectedIndex = slides.findIndex(
    (slide) => slide.id === state.selectedId,
  );
  const selectedSlideId = state.selectedId ?? slides[0]?.id;

  const setSelectedId = (tabId?: string | null) => {
    const index = tabs.findIndex(
      (_, index) => getTabId(baseId, index) === tabId,
    );
    const slide = slides[index];
    if (!slide) return;
    if (slide.id === selectedSlideId) return;
    state.scrollToSlide(slide.id);
  };

  return (
    <ak.TabProvider
      selectedId={getTabId(baseId, Math.max(0, selectedIndex))}
      setSelectedId={setSelectedId}
      rtl={state.rtl}
    >
      <ak.TabList
        aria-label="Slides"
        {...carouselTabList.jsx(variantProps)}
        {...rest}
      >
        {tabs.map((tab, index) => (
          <CarouselTabContext.Provider
            key={tab.key ?? index}
            value={{ id: getTabId(baseId, index), index }}
          >
            {tab}
          </CarouselTabContext.Provider>
        ))}
      </ak.TabList>
    </ak.TabProvider>
  );
}

export interface CarouselTabProps
  extends Omit<ak.TabProps, "id">, VariantProps<typeof carouselTab> {}

/**
 * Renders a dot tab in a `CarouselTabList` that picks the slide at its
 * position, named by the position, such as "Slide 2".
 * @example
 * <CarouselTabList>
 *   <CarouselTab />
 *   <CarouselTab aria-label="Mobile app" />
 * </CarouselTabList>
 */
export function CarouselTab(props: CarouselTabProps) {
  const context = useCarouselContext("CarouselTab");
  const tab = useContext(CarouselTabContext);
  if (!tab) {
    throw new Error("CarouselTab must be rendered inside a CarouselTabList.");
  }
  const [variantProps, rest] = splitProps(props, carouselTab);
  const slideId = ak.useStoreState(
    context.collection,
    (state) => state.renderedItems[tab.index]?.id,
  );
  return (
    <ak.Tab
      aria-label={`Slide ${tab.index + 1}`}
      aria-controls={slideId}
      {...carouselTab.jsx(variantProps)}
      {...rest}
      id={tab.id}
    />
  );
}

// A carousel button stands alone at its end of the row, so it takes no bar and
// no separator.
export interface CarouselButtonProps extends Omit<
  ButtonProps<typeof carouselButton>,
  "recipe" | "bar" | "separator"
> {}

/**
 * Renders a round button that scrolls a carousel toward its side, in an area at
 * that end of the row. The button takes the pointer over the whole area.
 * `CarouselScroller` renders one on each side. Children replace the chevron,
 * and the button keeps the label of its side, so give text children an
 * `aria-label` with the same text.
 * @example
 * <Carousel previousButton={{ "aria-label": "Earlier filters" }}>
 *   <CarouselScroller>
 *     <CarouselSlide>Dashboard</CarouselSlide>
 *   </CarouselScroller>
 * </Carousel>
 */
export function CarouselButton({ children, ...props }: CarouselButtonProps) {
  const viewport = useContext(CarouselContext)?.state.viewport;
  const [area, setArea] = useState<HTMLDivElement | null>(null);
  useWheelScroll(area, viewport);
  const Icon = props.$side === "start" ? IconChevronLeft : IconChevronRight;
  return (
    <div ref={setArea} {...carouselButtonArea.jsx({ $side: props.$side })}>
      <Button recipe={carouselButton} {...props}>
        {children ?? (
          <ButtonSlot>
            <Icon aria-hidden />
          </ButtonSlot>
        )}
      </Button>
    </div>
  );
}
