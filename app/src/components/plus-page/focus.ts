/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
/** The time in which the page goes to another part. */
const SCROLL_TIME = 500;

/** The keys that scroll the page, or go to another control of it. */
const moveKeys = new Set([
  "ArrowDown",
  "ArrowUp",
  "End",
  "Home",
  "PageDown",
  "PageUp",
  "Tab",
  " ",
]);

function easeOut(progress: number) {
  return 1 - (1 - progress) ** 3;
}

let stopScroll: (() => void) | null = null;

/**
 * Scrolls the page to a place in pixels. It stops when the person scrolls or
 * goes to another control.
 *
 * A smooth scroll of the browser would end too early, because the client router
 * scrolls the page itself when the address changes on the way.
 */
export function scrollPage(top: number) {
  stopScroll?.();
  const from = window.scrollY;
  const to = Math.max(0, top);
  if (Math.abs(to - from) < 1) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    window.scrollTo({ top: to, behavior: "instant" });
    return;
  }
  const controller = new AbortController();
  const { signal } = controller;
  const stop = () => {
    controller.abort();
    stopScroll = null;
  };
  stopScroll = stop;
  window.addEventListener("wheel", stop, { passive: true, signal });
  window.addEventListener("touchstart", stop, { passive: true, signal });
  const onKeyDown = (event: KeyboardEvent) => {
    // Such as in a menu, whose keys do not scroll the page.
    if (event.defaultPrevented) return;
    if (moveKeys.has(event.key)) stop();
  };
  window.addEventListener("keydown", onKeyDown, { signal });
  const startTime = performance.now();
  const step = (time: number) => {
    if (signal.aborted) return;
    const progress = Math.min(1, Math.max(0, time - startTime) / SCROLL_TIME);
    const next = from + (to - from) * easeOut(progress);
    window.scrollTo({ top: next, behavior: "instant" });
    if (progress < 1) {
      requestAnimationFrame(step);
      return;
    }
    stop();
  };
  requestAnimationFrame(step);
}

/** Focuses a part of the page that is no control. See style.css. */
export function focusPart(element: HTMLElement) {
  element.tabIndex = -1;
  element.focus({ preventScroll: true });
}

/** Whether the focus is on a control that is still there. */
export function hasFocus() {
  const { activeElement, body } = document;
  if (!activeElement || activeElement === body) return false;
  return !activeElement.closest("[inert]");
}

/** Finds a part of the page by its name in `data-part`. */
export function findPart(name: string) {
  return document.querySelector<HTMLElement>(`[data-part="${name}"]`);
}

interface ShowPartOptions {
  /** Scrolls also when the end of this element is out of view. */
  end?: HTMLElement | null;
}

/**
 * Scrolls to a part, right below the header, when most of it is out of view.
 */
export function showPart(element: HTMLElement, { end }: ShowPartOptions = {}) {
  const { top } = element.getBoundingClientRect();
  const margin = Number.parseFloat(getComputedStyle(element).scrollMarginTop);
  const isInView = end
    ? end.getBoundingClientRect().bottom <= window.innerHeight
    : top <= window.innerHeight * 0.6;
  if (top >= margin && isInView) return;
  scrollPage(top + window.scrollY - margin);
}

/**
 * Gives the focus to a part after an action of the person that took its own
 * control away. Without a name, or when that part is gone too, the first part
 * of the page gets it.
 */
export function restoreFocus(name?: string) {
  // The page renders first, and a dialog that closes can give the focus back
  // itself.
  setTimeout(() => {
    if (document.activeElement !== document.body) return;
    const part =
      (name && findPart(name)) ||
      document.querySelector<HTMLElement>("main [data-part]");
    if (!part) return;
    focusPart(part);
  }, 200);
}
