/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { RefObject } from "react";
import { useLayoutEffect } from "react";

interface Tracker {
  /** Shows where the element is on the page. It does not stick. */
  seat: HTMLElement;
  element: HTMLElement;
  distance?: number;
  shrinkTo: number;
  lead: number;
  progress: number | null;
}

const trackers = new Set<Tracker>();

function clamp(value: number) {
  return Math.min(1, Math.max(0, value));
}

/**
 * Writes the progress of each element. It reads all the places first and writes
 * later, so a scroll never makes the browser lay out the page twice. An element
 * that did not change gets no write, so most of the scroll costs nothing.
 */
export function updateSticks() {
  const places = [...trackers].map((tracker) => {
    const { top, height } = tracker.seat.getBoundingClientRect();
    return { tracker, top, height };
  });
  for (const { tracker, top, height } of places) {
    const { seat, element, shrinkTo, lead } = tracker;
    const distance = tracker.distance ?? height - shrinkTo;
    const place = Number(element.dataset.top ?? 0);
    const progress = clamp((place + lead - top) / Math.max(distance, 1));
    if (progress === tracker.progress) continue;
    tracker.progress = progress;
    element.style.setProperty("--scroll", progress.toFixed(4));
    // The page shows again in the place that the element leaves.
    seat.toggleAttribute("data-away", progress > 0);
  }
}

let stopTracking: (() => void) | null = null;

function startTracking() {
  // The content above an element can change its height.
  const observer = new ResizeObserver(updateSticks);
  observer.observe(document.body);
  window.addEventListener("scroll", updateSticks, { passive: true });
  window.addEventListener("resize", updateSticks);
  return () => {
    observer.disconnect();
    window.removeEventListener("scroll", updateSticks);
    window.removeEventListener("resize", updateSticks);
  };
}

export interface UseStickOptions {
  /**
   * The pixels of scroll in which `--scroll` goes from 0 to 1. Without it, the
   * content gets smaller as fast as the page scrolls, from the height of the
   * seat to `shrinkTo`.
   */
  distance?: number;
  /** The height of the content at the end, in pixels. */
  shrinkTo?: number;
  /** The pixels before its place at which `--scroll` starts to change. */
  lead?: number;
}

/**
 * Follows an element that the browser keeps in place with `position: sticky`.
 * JavaScript never moves it, so it never lags behind the page. It writes only
 * `--scroll`, for the styles that change on the way.
 *
 * Put the pixels from the top of the window in `data-top` of the element.
 */
export function useStick(
  seatRef: RefObject<HTMLElement | null>,
  ref: RefObject<HTMLElement | null>,
  { distance, shrinkTo = 0, lead = 0 }: UseStickOptions,
) {
  useLayoutEffect(() => {
    const seat = seatRef.current;
    const element = ref.current;
    if (!seat) return;
    if (!element) return;
    const tracker: Tracker = {
      seat,
      element,
      distance,
      shrinkTo,
      lead,
      progress: null,
    };
    trackers.add(tracker);
    stopTracking ??= startTracking();
    updateSticks();
    return () => {
      trackers.delete(tracker);
      if (trackers.size) return;
      stopTracking?.();
      stopTracking = null;
    };
  }, [seatRef, ref, distance, shrinkTo, lead]);
}

/** A CSS value on its way from the page to the header. */
export function mix(from: string, to: string, progress = "var(--p)") {
  return `calc((${from}) * (1 - ${progress}) + (${to}) * ${progress})`;
}

/** The time of a move from one step to another one. */
export const MOVE = 650;
export const moveEase = "cubic-bezier(0.65, 0, 0.35, 1)";

function ease(progress: number) {
  if (progress < 0.5) return 4 * progress ** 3;
  return 1 - (-2 * progress + 2) ** 3 / 2;
}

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

let stopScroll: (() => void) | null = null;

/**
 * Scrolls the page to a place that can move on the way, because the boxes above
 * it change their size at the same time. It stops when the person scrolls or
 * goes to another control.
 */
export function scrollPage(getTop: () => number | null, onEnd?: () => void) {
  stopScroll?.();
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
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const from = window.scrollY;
  const startTime = performance.now();
  // A little longer than the boxes, so the last frame has their last sizes.
  const duration = reduced ? 0 : MOVE + 60;
  const step = (time: number) => {
    if (signal.aborted) return;
    const progress = duration ? clamp((time - startTime) / duration) : 1;
    const top = getTop();
    if (top != null) {
      const next = from + (Math.max(0, top) - from) * ease(progress);
      window.scrollTo({ top: next, behavior: "instant" });
      updateSticks();
    }
    if (progress < 1) {
      requestAnimationFrame(step);
      return;
    }
    stop();
    onEnd?.();
  };
  requestAnimationFrame(step);
}
