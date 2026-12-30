import { getWindow } from "@ariakit/utils";
import { getClearRange } from "./carousel-clear.ts";
import {
  followSelectedTab,
  getCancelStatus,
  getMoveStatus,
  getStripTabs,
  isFixedTab,
  moveItem,
  prefersReducedMotion,
  slideTabs,
  updateSelectedTabFollow,
} from "./tab-reorder.ts";
import type { TabReorderParams } from "./tab-reorder.ts";

// Match Chrome's tab drag threshold for mouse and pen movement along the strip,
// in pixels.
const DRAG_DISTANCE = 10;
// Hold for this many milliseconds to drag. Moving beyond the tolerance sooner
// scrolls the strip or page.
const TOUCH_HOLD_TIME = 300;
// Allow slight finger movement during the hold, in pixels.
const TOUCH_HOLD_DISTANCE = 8;
// Within this many pixels of a clear edge, accelerate scrolling up to
// SCROLL_SPEED pixels per millisecond.
const SCROLL_EDGE = 48;
const SCROLL_SPEED = 0.7;
const SHIFT_TRANSITION = "translate 200ms cubic-bezier(0.3, 0, 0, 1)";

export interface TabDragParams extends TabReorderParams {
  /** Called when a press on a tab turns into a drag. */
  onDragStart?: (tab: HTMLElement) => void;
}

interface Press {
  pointerId: number;
  tab: HTMLElement;
  touch: boolean;
  x: number;
  y: number;
  timer: number;
}

interface InlineStyle {
  translate: string;
  transition: string;
  scale: string;
}

interface Drag {
  pointerId: number;
  tab: HTMLElement;
  touch: boolean;
  /** The tabs in the order of the page, and the index of the dragged tab. */
  tabs: HTMLElement[];
  from: number;
  /** The index that the tab takes if it drops now. */
  to: number;
  /** Where each tab starts along the strip at rest, and how wide it is. */
  starts: number[];
  sizes: number[];
  /** The room after each tab, which holds the gap and a separator. */
  gaps: number[];
  /** The separator before each tab, which stays between the same places. */
  separators: Array<HTMLElement | null>;
  /** The pointer along the strip when the drag started, and now. */
  origin: number;
  pointerX: number;
  time: number;
  frame: number;
  styles: Map<HTMLElement, InlineStyle>;
  /** The separators that hide beside the place of the dragged tab. */
  shy: Element[];
  release: () => void;
}

/**
 * Lets people drag the tabs of a strip to a new place, with a mouse, a pen, or
 * a long press of a finger. The tab follows the pointer along the strip, the
 * other tabs make room, and the strip scrolls near its ends. The order of the
 * tabs in the page doesn't change during the drag: the drop calls `onReorder`
 * once when the tab has a new place, and the Escape key puts the tab back.
 * Returns a function that stops this.
 */
export function observeTabDrag(params: TabDragParams) {
  const { strip, onReorder, announce, onDragStart } = params;
  const win = getWindow(strip);
  const doc = strip.ownerDocument;
  let press: Press | null = null;
  let drag: Drag | null = null;

  // Measure from the scrollable start so positions increase with tab index in
  // both directions.
  const isRtl = () => win.getComputedStyle(strip).direction === "rtl";
  const getPosition = (clientX: number, rtl: boolean) => {
    const offset = clientX - strip.getBoundingClientRect().left;
    const position = offset + strip.scrollLeft;
    return rtl ? -position : position;
  };
  const getStart = (element: HTMLElement, rtl: boolean) => {
    const rect = element.getBoundingClientRect();
    return getPosition(rtl ? rect.right : rect.left, rtl);
  };

  const removePointerListeners = () => {
    win.removeEventListener("pointermove", onPointerMove);
    win.removeEventListener("pointerup", onPointerUp);
    win.removeEventListener("pointercancel", onPointerCancel);
  };

  const endPress = () => {
    if (!press) return;
    win.clearTimeout(press.timer);
    press = null;
  };

  // Keep separator space with each position when a tab moves.
  const getStarts = (current: Drag, to: number) => {
    const order = moveItem(current.tabs, current.from, to);
    const starts = new Map<HTMLElement, number>();
    let start = current.starts[0] ?? 0;
    order.forEach((tab, index) => {
      starts.set(tab, start);
      const size = current.sizes[current.tabs.indexOf(tab)] ?? 0;
      start += size + (current.gaps[index] ?? 0);
    });
    return { order, starts };
  };

  const setShift = (element: HTMLElement, distance: number, rtl: boolean) => {
    const value = `${rtl ? -distance : distance}px 0`;
    if (element.style.translate === value) return;
    element.style.translate = value;
  };

  const shiftTabs = (current: Drag, to: number, rtl: boolean) => {
    const { order, starts } = getStarts(current, to);
    current.tabs.forEach((tab, index) => {
      const separator = current.separators[index];
      const occupant = order[index];
      const rest = current.starts[index] ?? 0;
      if (separator && occupant) {
        setShift(separator, (starts.get(occupant) ?? rest) - rest, rtl);
      }
      if (tab === current.tab) return;
      setShift(tab, (starts.get(tab) ?? rest) - rest, rtl);
    });
  };

  // Include the separator of the control after the strip. It follows the last
  // tab.
  const getSeparatorAfterStrip = () => {
    let next = strip.nextElementSibling;
    if (next?.classList.contains("ui-carousel-button-area")) {
      next = next.nextElementSibling;
    }
    return next?.classList.contains("ui-control-separator") ? next : null;
  };

  // CSS hides separators beside the selected tab in DOM order. During a drag
  // that order stays fixed, so mark the neighbors of the visual position with
  // data-shy.
  const markSeparators = (current: Drag, to: number) => {
    const before = current.separators[to] ?? null;
    const after =
      to === current.tabs.length - 1
        ? getSeparatorAfterStrip()
        : (current.separators[to + 1] ?? null);
    const shy = [before, after].filter((element) => element != null);
    for (const element of current.shy) {
      if (shy.includes(element)) continue;
      element.removeAttribute("data-shy");
    }
    for (const element of shy) {
      element.setAttribute("data-shy", "");
    }
    current.shy = shy;
  };

  const scrollNearEnd = (current: Drag, elapsed: number) => {
    const clear = getClearRange(strip);
    const before = clear.left + SCROLL_EDGE - current.pointerX;
    const after = current.pointerX - (clear.right - SCROLL_EDGE);
    const depth = Math.max(before, after);
    if (depth <= 0) return;
    const speed = Math.min(1, depth / SCROLL_EDGE) * SCROLL_SPEED;
    const distance = speed * elapsed * (before > after ? -1 : 1);
    strip.scrollTo({ left: strip.scrollLeft + distance, behavior: "instant" });
  };

  const place = (current: Drag) => {
    const rtl = isRtl();
    const rest = current.starts[current.from] ?? 0;
    const size = current.sizes[current.from] ?? 0;
    const first = current.starts[0] ?? 0;
    const lastIndex = current.tabs.length - 1;
    const end =
      (current.starts[lastIndex] ?? 0) + (current.sizes[lastIndex] ?? 0);
    const wanted = rest + getPosition(current.pointerX, rtl) - current.origin;
    const start = Math.max(first, Math.min(end - size, wanted));
    setShift(current.tab, start - rest, rtl);
    // The tab takes the place whose start is nearest to its own.
    let to = current.to;
    let nearest = Number.POSITIVE_INFINITY;
    for (let index = 0; index <= lastIndex; index++) {
      const place = getStarts(current, index).starts.get(current.tab) ?? 0;
      const distance = Math.abs(place - start);
      if (distance >= nearest) continue;
      nearest = distance;
      to = index;
    }
    if (to === current.to) return;
    current.to = to;
    shiftTabs(current, to, rtl);
    markSeparators(current, to);
  };

  const step = (time: number) => {
    const current = drag;
    if (!current) return;
    current.frame = win.requestAnimationFrame(step);
    scrollNearEnd(current, Math.min(50, time - current.time));
    current.time = time;
    place(current);
    // Keep the selected folder's shape in sync with its position each frame.
    updateSelectedTabFollow(strip);
  };

  // Use the current pointer position, which may have crossed the drag threshold
  // or stayed still through a long press.
  const startDrag = (pointerX: number) => {
    if (!press) return;
    const { pointerId, tab, touch, x } = press;
    endPress();
    const tabs = getStripTabs(strip);
    const from = tabs.indexOf(tab);
    // A tab can become disabled or start closing during a long press.
    const movable = from >= 0 && !isFixedTab(tab);
    if (!movable) {
      removePointerListeners();
      return;
    }
    const rtl = isRtl();
    const { translate, transition: tabTransition, scale } = tab.style;
    const styles = new Map<HTMLElement, InlineStyle>([
      [tab, { translate, transition: tabTransition, scale }],
    ]);
    // Pressed, unselected tabs shrink. Restore full size before measuring the
    // tab and gaps, and keep it through the drag.
    tab.style.transition = "none";
    tab.style.scale = "none";
    const starts = tabs.map((item) => getStart(item, rtl));
    const sizes = tabs.map((item) => item.getBoundingClientRect().width);
    const gaps = tabs.map((_, index) => {
      const next = starts[index + 1];
      if (next == null) return 0;
      return next - (starts[index] ?? 0) - (sizes[index] ?? 0);
    });
    const children = Array.from(
      strip.querySelectorAll<HTMLElement>(":scope > *"),
    );
    const separators = tabs.map((item) => {
      const previous = children[children.indexOf(item) - 1];
      if (!previous?.classList.contains("ui-control-separator")) return null;
      return previous;
    });
    const reducedMotion = prefersReducedMotion(strip);
    const transition = reducedMotion ? "none" : SHIFT_TRANSITION;
    const separatorTransition = reducedMotion
      ? "none"
      : `${SHIFT_TRANSITION}, opacity 200ms ease-out`;
    for (const element of [...tabs, ...separators]) {
      if (!element) continue;
      if (element === tab) continue;
      styles.set(element, {
        translate: element.style.translate,
        transition: element.style.transition,
        scale: element.style.scale,
      });
      if (tabs.includes(element)) {
        element.style.transition = transition;
      } else {
        // A separator also fades as it hides beside the dragged tab.
        element.style.transition = separatorTransition;
      }
    }
    drag = {
      pointerId,
      tab,
      touch,
      tabs,
      from,
      to: from,
      starts,
      sizes,
      gaps,
      separators,
      origin: getPosition(x, rtl),
      pointerX,
      time: win.performance.now(),
      frame: 0,
      styles,
      shy: [],
      release: followSelectedTab(strip),
    };
    tab.setAttribute("data-dragging", "");
    strip.setAttribute("data-tab-dragging", "");
    markSeparators(drag, from);
    tab.setPointerCapture(pointerId);
    doc.addEventListener("keydown", onKeyDown, true);
    win.addEventListener("blur", cancelDrag);
    onDragStart?.(tab);
    drag.frame = win.requestAnimationFrame(step);
  };

  // Slide from the current visual positions to the final order, even on
  // cancellation.
  const endDrag = (change?: () => void) => {
    const current = drag;
    if (!current) return;
    drag = null;
    win.cancelAnimationFrame(current.frame);
    removePointerListeners();
    doc.removeEventListener("keydown", onKeyDown, true);
    win.removeEventListener("blur", cancelDrag);
    if (current.tab.hasPointerCapture(current.pointerId)) {
      current.tab.releasePointerCapture(current.pointerId);
    }
    const restore = () => {
      current.tab.removeAttribute("data-dragging");
      strip.removeAttribute("data-tab-dragging");
      for (const element of current.shy) {
        element.removeAttribute("data-shy");
      }
      for (const [element, style] of current.styles) {
        element.style.translate = style.translate;
        element.style.transition = style.transition;
        element.style.scale = style.scale;
      }
    };
    try {
      slideTabs({
        strip,
        tab: current.tab,
        change: () => {
          restore();
          change?.();
        },
      });
    } finally {
      // The slide holds the shape of the tab on its own, also when the change
      // throws.
      current.release();
    }
  };

  const cancelDrag = () => {
    const current = drag;
    if (!current) return;
    endDrag();
    const { tab, tabs, from } = current;
    announce(getCancelStatus(tab, from, tabs.length));
  };

  // Suppress the click after pointer release so dropping can't activate the tab
  // or its close button.
  const dropClick = () => {
    const onClick = (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
    };
    win.addEventListener("click", onClick, { capture: true, once: true });
    win.setTimeout(() => win.removeEventListener("click", onClick, true));
  };

  // Escape cancels the drag before pointer release. Suppress the eventual
  // click, but stop waiting on blur or cleanup since a release outside the
  // window may never arrive.
  let stopRelease: (() => void) | null = null;
  const dropClickAfterRelease = (pointerId: number) => {
    stopRelease?.();
    const stop = () => {
      stopRelease = null;
      win.removeEventListener("pointerup", onRelease);
      win.removeEventListener("pointercancel", onCancel);
      win.removeEventListener("blur", stop);
    };
    const onRelease = (event: PointerEvent) => {
      if (event.pointerId !== pointerId) return;
      stop();
      dropClick();
    };
    const onCancel = (event: PointerEvent) => {
      if (event.pointerId !== pointerId) return;
      stop();
    };
    win.addEventListener("pointerup", onRelease);
    win.addEventListener("pointercancel", onCancel);
    win.addEventListener("blur", stop);
    stopRelease = stop;
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    if (!drag) return;
    const { pointerId } = drag;
    // The key ends the drag, and doesn't also close a dialog around the tabs.
    event.preventDefault();
    event.stopPropagation();
    cancelDrag();
    dropClickAfterRelease(pointerId);
  };

  const onPointerMove = (event: PointerEvent) => {
    if (drag) {
      if (event.pointerId !== drag.pointerId) return;
      drag.pointerX = event.clientX;
      return;
    }
    if (!press) return;
    if (event.pointerId !== press.pointerId) return;
    const x = Math.abs(event.clientX - press.x);
    const y = Math.abs(event.clientY - press.y);
    if (!press.touch) {
      if (x < DRAG_DISTANCE) return;
      startDrag(event.clientX);
      return;
    }
    // A finger that moves before the tab is up scrolls instead.
    if (Math.hypot(x, y) < TOUCH_HOLD_DISTANCE) return;
    endPress();
    removePointerListeners();
  };

  const onPointerUp = (event: PointerEvent) => {
    if (press?.pointerId === event.pointerId) {
      endPress();
      removePointerListeners();
      return;
    }
    const current = drag;
    if (!current) return;
    if (event.pointerId !== current.pointerId) return;
    dropClick();
    // The pointer can move and go up between two frames.
    current.pointerX = event.clientX;
    place(current);
    const { tab, tabs, from, to } = current;
    if (to === from) {
      endDrag();
      return;
    }
    // New tabs have no original position. Skip onReorder if any appeared or the
    // dragged tab closed or became fixed. Filter out other closed tabs.
    const stripTabs = getStripTabs(strip);
    const opened = stripTabs.some((item) => !tabs.includes(item));
    const movable = !opened && stripTabs.includes(tab) && !isFixedTab(tab);
    if (!movable) {
      endDrag();
      return;
    }
    const order = moveItem(tabs, from, to).filter((item) => {
      return stripTabs.includes(item);
    });
    // Without the tabs that closed, the tab can be back at its place.
    const moved = order.some((item, index) => item !== stripTabs[index]);
    if (!moved) {
      endDrag();
      return;
    }
    const ids = order.map((item) => item.id);
    endDrag(() => onReorder(ids));
    announce(getMoveStatus(tab, order.indexOf(tab), order.length));
  };

  const onPointerCancel = (event: PointerEvent) => {
    if (press?.pointerId === event.pointerId) {
      endPress();
      removePointerListeners();
      return;
    }
    if (drag?.pointerId !== event.pointerId) return;
    cancelDrag();
  };

  const onPointerDown = (event: PointerEvent) => {
    if (press) return;
    if (drag) return;
    if (!event.isPrimary) return;
    if (event.button !== 0) return;
    // A press with the Control key opens the context menu on Apple devices.
    if (event.ctrlKey) return;
    const tabs = getStripTabs(strip);
    if (tabs.length < 2) return;
    const tab = tabs.find((item) => event.composedPath().includes(item));
    if (!tab) return;
    if (isFixedTab(tab)) return;
    const mark = tab.querySelector(".ui-tab-remove");
    if (mark && event.composedPath().includes(mark)) return;
    const touch = event.pointerType === "touch";
    const { pointerId, clientX: x, clientY: y } = event;
    const timer = touch
      ? win.setTimeout(() => startDrag(x), TOUCH_HOLD_TIME)
      : 0;
    press = { pointerId, tab, touch, x, y, timer };
    win.addEventListener("pointermove", onPointerMove);
    win.addEventListener("pointerup", onPointerUp);
    win.addEventListener("pointercancel", onPointerCancel);
  };

  // Register before touch starts, when the browser decides whether to scroll
  // and cancel the pointer. Prevent scrolling only during a touch drag.
  const onTouchMove = (event: TouchEvent) => {
    if (!drag?.touch) return;
    if (!event.cancelable) return;
    event.preventDefault();
  };

  // A long press also opens the context menu, or the preview of a link.
  const onContextMenu = (event: MouseEvent) => {
    if (!press?.touch && !drag?.touch) return;
    event.preventDefault();
  };

  // A tab that renders a link would start the drag of the link.
  const onDragStartNative = (event: DragEvent) => {
    event.preventDefault();
  };

  const { style } = strip;
  const touchCallout = style.getPropertyValue("-webkit-touch-callout");
  style.setProperty("-webkit-touch-callout", "none");
  strip.addEventListener("pointerdown", onPointerDown);
  strip.addEventListener("touchmove", onTouchMove, { passive: false });
  strip.addEventListener("contextmenu", onContextMenu);
  strip.addEventListener("dragstart", onDragStartNative);
  return () => {
    endPress();
    endDrag();
    stopRelease?.();
    removePointerListeners();
    style.setProperty("-webkit-touch-callout", touchCallout);
    strip.removeEventListener("pointerdown", onPointerDown);
    strip.removeEventListener("touchmove", onTouchMove);
    strip.removeEventListener("contextmenu", onContextMenu);
    strip.removeEventListener("dragstart", onDragStartNative);
  };
}
