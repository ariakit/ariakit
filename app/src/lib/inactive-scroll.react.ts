/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import type { PreviewScrollMessage } from "#app/lib/preview-embed.ts";

// Chrome scrolls about 40 pixels for each line of a line-based wheel event.
const WHEEL_LINE_HEIGHT = 40;

function getScrollParent(element: Element) {
  let parent = element.parentElement;
  while (parent) {
    const { overflowY } = getComputedStyle(parent);
    const scrollable = /auto|scroll/.test(overflowY);
    if (scrollable && parent.scrollHeight > parent.clientHeight) {
      return parent;
    }
    parent = parent.parentElement;
  }
  return element.ownerDocument.scrollingElement;
}

type WheelDelta = Pick<PreviewScrollMessage, "deltaX" | "deltaY" | "deltaMode">;

/**
 * Scrolls the page around an inactive preview with a wheel event that the
 * preview received over one of its own scroll containers.
 */
export function scrollPage(element: Element, wheel: WheelDelta) {
  const scrollParent = getScrollParent(element);
  if (!scrollParent) return;
  const getDelta = (delta: number, pageSize: number) => {
    if (wheel.deltaMode === WheelEvent.DOM_DELTA_LINE) {
      return delta * WHEEL_LINE_HEIGHT;
    }
    if (wheel.deltaMode === WheelEvent.DOM_DELTA_PAGE) {
      return delta * pageSize;
    }
    return delta;
  };
  scrollParent.scrollBy({
    left: getDelta(wheel.deltaX, scrollParent.clientWidth),
    top: getDelta(wheel.deltaY, scrollParent.clientHeight),
    behavior: "instant",
  });
}

/**
 * Returns whether the element keeps wheel scrolling from reaching the page. A
 * container with contained overscroll, such as a popover, does so even when its
 * content fits.
 */
function isScrollContainer(element: Element) {
  const style = getComputedStyle(element);
  const scrollsY =
    /auto|scroll/.test(style.overflowY) &&
    (element.scrollHeight > element.clientHeight ||
      style.overscrollBehaviorY !== "auto");
  const scrollsX =
    /auto|scroll/.test(style.overflowX) &&
    (element.scrollWidth > element.clientWidth ||
      style.overscrollBehaviorX !== "auto");
  return scrollsY || scrollsX;
}

/**
 * Returns a function that tells the direction of the wheel gesture that an
 * event belongs to. A gesture is a run of events close in time, such as a swipe
 * on a trackpad with its momentum. It scrolls horizontally once it moved more
 * sideways than up or down, so a vertical swipe that drifts sideways still
 * scrolls the page. Trackpads start a gesture with deltas of a pixel or two, so
 * a gesture that leans sideways stays undecided until it moves further.
 */
function createWheelGesture() {
  let movedX = 0;
  let movedY = 0;
  let time = Number.NEGATIVE_INFINITY;
  return (event: WheelEvent) => {
    if (event.timeStamp - time > 200) {
      movedX = 0;
      movedY = 0;
    }
    time = event.timeStamp;
    // Browsers on Windows and Linux can report a wheel with Shift, which
    // scrolls horizontally, as a vertical delta.
    const shifted = event.shiftKey && !event.deltaX;
    // Lines and pages are whole steps of a mouse wheel.
    const scale =
      event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? 1 : WHEEL_LINE_HEIGHT;
    movedX += Math.abs(shifted ? event.deltaY : event.deltaX) * scale;
    movedY += Math.abs(shifted ? 0 : event.deltaY) * scale;
    if (movedX <= movedY) return "vertical";
    if (movedX < 10) return "undecided";
    return "horizontal";
  };
}

/**
 * Returns the value of a search field, or an empty string for other targets.
 */
function getSearchValue(target: EventTarget | null) {
  if (!(target instanceof HTMLInputElement)) return "";
  if (target.type !== "search") return "";
  return target.value;
}

/**
 * Calls `callback` for a key press that is an Escape that nothing on the page
 * handles, which makes a preview inactive. The browser closes a modal dialog or
 * a popover, and clears a search field, with an Escape that the page doesn't
 * prevent, after the keydown event. The script of a preview frame checks the
 * same. See preview-embed.ts.
 */
export function onUnhandledEscape(
  event: KeyboardEvent,
  doc: Document,
  callback: () => void,
) {
  if (!event.isTrusted) return;
  if (event.key !== "Escape") return;
  if (event.defaultPrevented) return;
  // The Escape cancels the composition of an input method. Safari can send the
  // key after compositionend, with the keyCode of an input method.
  if (event.isComposing) return;
  if (event.keyCode === 229) return;
  // A browser that doesn't parse a selector counts the Escape as unhandled.
  const matchesAny = (selector: string) => {
    try {
      return !!doc.querySelector(selector);
    } catch {
      return false;
    }
  };
  if (matchesAny(":modal")) return;
  if (matchesAny(":popover-open:not([popover=manual i])")) return;
  const { target } = event;
  const value = getSearchValue(target);
  if (!value) {
    callback();
    return;
  }
  // A read-only field keeps its value, and not every browser clears one, so the
  // check waits until the browser is done.
  setTimeout(() => {
    if (getSearchValue(target) !== value) return;
    callback();
  });
}

/**
 * Returns whether focus is in a frame outside the card, such as another preview
 * frame. Going back to that frame moves no focus in this document, so a card
 * that a horizontal scroll activated without focus would stay active.
 */
export function isFocusInOtherFrame(card: Element) {
  const focused = card.ownerDocument.activeElement;
  if (focused?.localName !== "iframe") return false;
  return !card.contains(focused);
}

/**
 * Returns whether the document shows classic scrollbars, which take room.
 * Stopping a scroll container would hide its scrollbar and reflow its content,
 * as on a laptop with a touch screen. Phones and tablets show overlay
 * scrollbars, which take none.
 */
function hasClassicScrollbars(doc: Document) {
  const probe = doc.createElement("div");
  probe.style.cssText =
    "position: fixed; width: 100px; height: 100px; overflow: scroll; visibility: hidden";
  doc.body.appendChild(probe);
  const classic = probe.offsetWidth > probe.clientWidth;
  probe.remove();
  return classic;
}

function hasScrollOverflow(element: Element) {
  const style = getComputedStyle(element);
  return (
    /auto|scroll/.test(style.overflowX) || /auto|scroll/.test(style.overflowY)
  );
}

/**
 * Lets an inline preview scroll only after a click, a tap, a key, or a focus
 * move in its card, or a horizontal scroll, as a preview frame does, and until
 * an Escape that the example doesn't handle. Until then, vertical wheel events
 * and touches over its scroll containers scroll the page, so scrolling the page
 * over the card does not get stuck in it. Reports whether the preview scrolls
 * to `onActiveChange`. Returns a function that activates the preview, such as
 * when the person resizes it with the handle. An element outside a preview
 * card, such as the stage of a drawing, is its own card.
 */
export function useInactiveScroll(
  ref: RefObject<HTMLElement | null>,
  onActiveChange: (active: boolean) => void,
) {
  const activeRef = useRef(false);
  // Lets the returned function update the touch scroll lock and the card.
  const activeChangeRef = useRef<() => void>(undefined);

  useEffect(() => {
    const viewport = ref.current;
    if (!viewport) return;
    const doc = viewport.ownerDocument;
    // Controls in the card, such as the resize handle, keep focus while the
    // preview is active.
    const card = viewport.closest("[data-preview-card]") ?? viewport;
    // The preview stays active until a click or focus moves elsewhere. Focus
    // can also fall back to the body, such as when a focused button becomes
    // disabled, which keeps a preview frame active too.
    activeRef.current = card.contains(doc.activeElement);
    // A horizontal scroll activates the preview without moving focus, so focus
    // can stay on the docs page until it moves again.
    let scrollFocus: Element | null = null;
    const isInCard = (target: EventTarget | null) => {
      return target instanceof Node && card.contains(target);
    };
    const isActive = () => {
      if (!activeRef.current) return false;
      const focused = doc.activeElement;
      // A click in a preview frame moves focus to it without a pointer or focus
      // event in this document.
      if (!focused) return true;
      if (focused === doc.body) return true;
      if (focused === scrollFocus) return true;
      return card.contains(focused);
    };

    // A touch cannot pass its scrolling to the page like the wheel. On a touch
    // screen, an inactive preview stops its scroll containers, so the browser
    // scrolls the page. See base.css. The browser picks the scroller when a
    // touch starts, and iOS Safari cancels the touch if that scroller stops
    // during it, so the containers stop before any touch. This includes
    // containers whose content fits, since it can overflow later without a DOM
    // change, such as when the viewport rotates.
    const touchScreen = window.matchMedia("(any-pointer: coarse)");
    const scrollLocked = new Set<Element>();
    let lockable = false;
    const updateScrollLock = () => {
      const locked = lockable && !isActive();
      for (const element of scrollLocked) {
        if (locked && viewport.contains(element)) continue;
        element.removeAttribute("data-preview-scroll-lock");
        scrollLocked.delete(element);
      }
      if (!locked) return;
      for (const element of [viewport, ...viewport.querySelectorAll("*")]) {
        if (scrollLocked.has(element)) continue;
        if (!hasScrollOverflow(element)) continue;
        // Hydration would report the attribute on server-rendered containers as
        // a mismatch, so islands wait until they drop ssr. React can still be
        // hydrating then, which only development builds report.
        if (element.closest("astro-island[ssr]")) continue;
        element.setAttribute("data-preview-scroll-lock", "");
        scrollLocked.add(element);
      }
    };
    // Waits for focus to settle, and lets a burst of changes update the lock
    // and the card once.
    let updateFrame = 0;
    const scheduleUpdate = () => {
      if (updateFrame) return;
      updateFrame = requestAnimationFrame(() => {
        updateFrame = 0;
        updateScrollLock();
        onActiveChange(isActive());
      });
    };
    activeChangeRef.current = scheduleUpdate;
    // Scroll containers, such as popups, can appear in the example.
    const scrollLockObserver = new MutationObserver((records) => {
      const changed = records.some(
        (record) => record.attributeName !== "data-preview-scroll-lock",
      );
      if (!changed) return;
      scheduleUpdate();
    });
    const observeScrollLock = () => {
      scrollLockObserver.disconnect();
      lockable = touchScreen.matches && !hasClassicScrollbars(doc);
      if (lockable) {
        scrollLockObserver.observe(viewport, {
          attributes: true,
          childList: true,
          subtree: true,
        });
      }
      updateScrollLock();
    };

    // Runs in the capture phase, before the handle activates the preview.
    const updateActive = (event: Event) => {
      activeRef.current = isInCard(event.target);
      scrollFocus = null;
      scheduleUpdate();
    };
    // A horizontal scroll does not move the page, so an inactive preview keeps
    // it and becomes active, which lets it scroll vertically too. The card
    // takes focus from another frame, as a click on the card does.
    const activateFromScroll = () => {
      if (card instanceof HTMLElement && isFocusInOtherFrame(card)) {
        card.focus({ preventScroll: true });
        return;
      }
      activeRef.current = true;
      scrollFocus = doc.activeElement;
      scheduleUpdate();
    };
    // A touch or pen in the card can start a scroll of the page, so only the
    // click of a tap activates the preview. A tap that stops a scrolling page
    // does not click.
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" && isInCard(event.target)) return;
      updateActive(event);
    };
    // A touch on the card outside the example that scrolls the page cancels the
    // pointer instead of clicking, so the person moved on as with a touch on
    // the docs page. A touch that scrolls the example keeps it active.
    const onPointerCancel = (event: PointerEvent) => {
      if (event.pointerType === "mouse") return;
      if (!isInCard(event.target)) return;
      if (event.target instanceof Node && viewport.contains(event.target)) {
        return;
      }
      activeRef.current = false;
      scheduleUpdate();
    };
    // iOS Safari clicks on a tap only when an ancestor of the target below the
    // body listens to clicks, so the listener is on the card.
    const onClick = () => {
      activeRef.current = true;
      scheduleUpdate();
    };
    // A key in the card makes the preview active again after an Escape or a
    // touch on the page left focus in it, as in a preview frame. It runs before
    // the Escape listener below.
    const onKeyDownCapture = (event: KeyboardEvent) => {
      if (!event.isTrusted) return;
      if (!isInCard(event.target)) return;
      activeRef.current = true;
      scrollFocus = null;
      scheduleUpdate();
    };
    // An Escape that the example doesn't handle makes the preview inactive, as
    // in a preview frame. Focus stays where it is.
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isInCard(event.target)) return;
      onUnhandledEscape(event, doc, () => {
        activeRef.current = false;
        scrollFocus = null;
        scheduleUpdate();
      });
    };
    const isInScrollContainer = (target: EventTarget | null) => {
      // The listener is on the viewport, so the target is in its document.
      let element = target instanceof Element ? target : null;
      while (element) {
        if (isScrollContainer(element)) return true;
        if (element === viewport) return false;
        element = element.parentElement;
      }
      return false;
    };
    // A container with contained overscroll, such as a popover, keeps a
    // horizontal scroll from its ancestors.
    const scrollsHorizontally = (target: EventTarget | null) => {
      let element = target instanceof Element ? target : null;
      while (element) {
        const style = getComputedStyle(element);
        if (/auto|scroll/.test(style.overflowX)) {
          if (element.scrollWidth > element.clientWidth) return true;
          if (style.overscrollBehaviorX !== "auto") return false;
        }
        if (element === viewport) return false;
        element = element.parentElement;
      }
      return false;
    };
    const getWheelDirection = createWheelGesture();
    const onWheel = (event: WheelEvent) => {
      if (isActive()) return;
      // Pinch zoom on trackpads sends wheel events with ctrlKey.
      if (event.ctrlKey) return;
      const direction = getWheelDirection(event);
      if (direction !== "vertical" && scrollsHorizontally(event.target)) {
        if (direction === "horizontal") {
          activateFromScroll();
          return;
        }
        // The first deltas of a horizontal gesture would scroll the page a few
        // pixels, so they scroll nothing until the direction is clear.
        // Preventing them, instead of letting them through, keeps the later
        // events of the gesture cancelable.
        event.preventDefault();
        return;
      }
      if (!isInScrollContainer(event.target)) return;
      event.preventDefault();
      scrollPage(viewport, event);
    };
    // A touch that scrolls the example or one of its containers, and moves more
    // sideways than up or down, activates the preview. Changing the overflow of
    // the scroller during the touch could cancel it in iOS Safari, as stopping
    // it does, so the preview becomes active once the touch ends.
    let touchStart: { target: Node; x: number; y: number } | null = null;
    let touchScrolled = false;
    const onTouchStart = (event: TouchEvent) => {
      touchScrolled = false;
      touchStart = null;
      // A pinch zoom with more fingers does not scroll a container.
      if (event.touches.length !== 1) return;
      const touch = event.touches[0];
      if (!touch) return;
      if (!(event.target instanceof Node)) return;
      touchStart = { target: event.target, x: touch.clientX, y: touch.clientY };
    };
    const onScroll = (event: Event) => {
      if (!touchStart) return;
      if (!(event.target instanceof Element)) return;
      if (!event.target.contains(touchStart.target)) return;
      touchScrolled = true;
    };
    const onTouchEnd = (event: TouchEvent) => {
      if (event.touches.length) return;
      const start = touchStart;
      const scrolled = touchScrolled;
      touchStart = null;
      touchScrolled = false;
      if (!start || !scrolled) return;
      if (isActive()) return;
      const touch = event.changedTouches[0];
      if (!touch) return;
      const movedX = Math.abs(touch.clientX - start.x);
      const movedY = Math.abs(touch.clientY - start.y);
      if (movedX <= movedY) return;
      activateFromScroll();
    };
    observeScrollLock();
    // Focus can already be in the card, such as when a person tabbed into it
    // before it hydrated.
    onActiveChange(isActive());
    touchScreen.addEventListener("change", observeScrollLock);
    doc.addEventListener("pointerdown", onPointerDown, true);
    doc.addEventListener("pointercancel", onPointerCancel, true);
    doc.addEventListener("focusin", updateActive, true);
    doc.addEventListener("keydown", onKeyDownCapture, true);
    // An Ariakit popup stops the Escape that closes it on the document, so this
    // listener on the window doesn't get that one.
    window.addEventListener("keydown", onKeyDown);
    // Focus that moves to a preview frame blurs the window.
    window.addEventListener("blur", scheduleUpdate);
    // A media query can make an element a scroll container.
    window.addEventListener("resize", scheduleUpdate);
    card.addEventListener("click", onClick, true);
    viewport.addEventListener("wheel", onWheel, { passive: false });
    viewport.addEventListener("touchstart", onTouchStart, { passive: true });
    // Scroll events on elements don't bubble, so the listener captures them.
    viewport.addEventListener("scroll", onScroll, true);
    viewport.addEventListener("touchend", onTouchEnd);
    viewport.addEventListener("touchcancel", onTouchEnd);
    return () => {
      cancelAnimationFrame(updateFrame);
      scrollLockObserver.disconnect();
      activeChangeRef.current = undefined;
      for (const element of scrollLocked) {
        element.removeAttribute("data-preview-scroll-lock");
      }
      touchScreen.removeEventListener("change", observeScrollLock);
      doc.removeEventListener("pointerdown", onPointerDown, true);
      doc.removeEventListener("pointercancel", onPointerCancel, true);
      doc.removeEventListener("focusin", updateActive, true);
      doc.removeEventListener("keydown", onKeyDownCapture, true);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("blur", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      card.removeEventListener("click", onClick, true);
      viewport.removeEventListener("wheel", onWheel);
      viewport.removeEventListener("touchstart", onTouchStart);
      viewport.removeEventListener("scroll", onScroll, true);
      viewport.removeEventListener("touchend", onTouchEnd);
      viewport.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [ref, onActiveChange]);

  return () => {
    activeRef.current = true;
    activeChangeRef.current?.();
  };
}
