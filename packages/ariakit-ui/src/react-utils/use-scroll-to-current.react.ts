import { useHydrationEffect, useSafeLayoutEffect } from "@ariakit/react-utils";
import { getActiveElement, getDocument, getWindow } from "@ariakit/utils";
import * as React from "react";
import {
  getScrollPadding,
  isScrollContainer,
  isVisible,
} from "../utils/scroll-container.ts";

// Matches the values that `ui-selected` takes. Router links set the attribute
// themselves, so the DOM is the only place that has all current links.
const CURRENT_SELECTOR =
  "[aria-current]:not([aria-current=''], [aria-current='false'])";

const MAIN_SELECTOR = "main, [role='main']";

function getCurrentLinks(root: HTMLElement) {
  return [...root.querySelectorAll<HTMLElement>(CURRENT_SELECTOR)];
}

/**
 * Returns the nearest scroll container around the link. One that holds the main
 * content scrolls the page, so it doesn't count.
 */
function getScrollBox(link: HTMLElement) {
  const doc = getDocument(link);
  let box = link.parentElement;
  while (box && box !== doc.body && box !== doc.documentElement) {
    if (box.matches(MAIN_SELECTOR)) return null;
    if (box.querySelector(MAIN_SELECTOR)) return null;
    if (isScrollContainer(box)) return box;
    box = box.parentElement;
  }
  return null;
}

/**
 * Returns how far the box scrolls to put the link in the middle, or `0` when
 * the middle of the link is in view, such as after a click on it.
 */
function getDistance(box: HTMLElement, link: HTMLElement) {
  const style = getWindow(box).getComputedStyle(box);
  const height = box.clientHeight;
  // Rects include the CSS zoom of the box, unlike its lengths.
  const zoom = box.currentCSSZoom || 1;
  const boxTop = box.getBoundingClientRect().top / zoom + box.clientTop;
  const linkRect = link.getBoundingClientRect();
  const middle = (linkRect.top + linkRect.bottom) / 2 / zoom - boxTop;
  const start = getScrollPadding(style.scrollPaddingTop, height);
  const end = height - getScrollPadding(style.scrollPaddingBottom, height);
  if (middle > start && middle < end) return 0;
  return middle - (start + end) / 2;
}

/**
 * Whether two links are for the same page, such as one in a list of favorites
 * and one in the full list. Rows that change the view of an app can all have
 * the same address, or none, so their text counts too.
 */
function isSamePage(link: HTMLElement, other: HTMLElement) {
  if (link.getAttribute("href") !== other.getAttribute("href")) return false;
  return link.textContent === other.textContent;
}

/**
 * Whether the navigation has another link to the same page in view.
 */
function hasTwinInView(root: HTMLElement, link: HTMLElement) {
  return getCurrentLinks(root).some((twin) => {
    if (twin === link) return false;
    if (!isSamePage(twin, link)) return false;
    if (!isVisible(twin)) return false;
    const box = getScrollBox(twin);
    return !!box && !getDistance(box, twin);
  });
}

/**
 * Whether the focus is on the button of the section that holds the link, such
 * as when the person has just opened it.
 */
function isSectionButtonFocused(link: HTMLElement, box: HTMLElement) {
  const button = getActiveElement(link)?.closest("[aria-controls]");
  if (!button) return false;
  if (!box.contains(button)) return false;
  const sectionId = button.getAttribute("aria-controls") ?? "";
  const section = getDocument(link).getElementById(sectionId);
  return !!section?.contains(link);
}

function getTransitions(root: HTMLElement) {
  return root
    .getAnimations({ subtree: true })
    .filter((animation) => "transitionProperty" in animation);
}

/**
 * Returns what the function returns when it measures the page as it is after
 * the transitions, such as those of an opening disclosure, which then go on.
 */
function measureFinalLayout<T>(transitions: Animation[], measure: () => T) {
  const times = transitions.map((transition) => transition.currentTime);
  for (const transition of transitions) {
    const endTime = transition.effect?.getComputedTiming().endTime;
    transition.currentTime = endTime ?? 0;
  }
  const result = measure();
  transitions.forEach((transition, index) => {
    transition.currentTime = times[index] ?? 0;
  });
  return result;
}

interface ScrollToTopParams {
  box: HTMLElement;
  top: number;
  transitions: Animation[];
}

/**
 * Scrolls the box to a position, and keeps it there until the transitions end.
 * An opening disclosure in the box limits how far it can scroll, and one that
 * closes moves the links. The person can take over with a scroll of their own.
 * Returns a function that stops it.
 */
function scrollToTop({ box, top, transitions }: ScrollToTopParams) {
  const win = getWindow(box);
  const controller = new win.AbortController();
  const { signal } = controller;
  const stop = () => controller.abort();
  const scroll = () => {
    if (signal.aborted) return;
    const running = transitions.some(
      ({ playState }) => playState === "running",
    );
    box.scrollTo({ top, behavior: "instant" });
    if (running) {
      win.requestAnimationFrame(scroll);
    } else {
      stop();
    }
  };
  for (const type of ["wheel", "touchmove", "pointerdown", "keydown"]) {
    box.addEventListener(type, stop, { signal, passive: true });
  }
  scroll();
  return stop;
}

export interface UseScrollToCurrentParams {
  /** The navigation element, which holds the links. */
  rootRef: React.RefObject<HTMLElement | null>;
  /** Whether the navigation scrolls to its current link. */
  enabled: boolean;
}

/**
 * Scrolls the list around the current link of a navigation to bring it into
 * view when the navigation first shows and when the current link changes. The
 * page never scrolls.
 * @example
 * useScrollToCurrent({ rootRef, enabled: true });
 */
export function useScrollToCurrent({
  rootRef,
  enabled,
}: UseScrollToCurrentParams) {
  // Whether the navigation hydrated and didn't scroll to a link yet.
  const hydratedRef = React.useRef(false);

  useHydrationEffect(() => {
    hydratedRef.current = true;
  });

  useSafeLayoutEffect(() => {
    if (!enabled) return;
    const root = rootRef.current;
    if (!root) return;
    const win = getWindow(root);
    let link: HTMLElement | null = null;
    // A link without a box, such as in a closed disclosure or a hidden sidebar,
    // comes into view once it has one.
    let pending = false;
    // Whether the navigation had a box in the last report.
    let shown = false;
    let stopScroll: (() => void) | null = null;

    // `mayFollowOpening` is whether a section that opens can be what gave the
    // link its box, and not the navigation or the page that just showed.
    const reveal = (mayFollowOpening: boolean) => {
      if (!pending) return;
      if (!link) return;
      if (!isVisible(link)) return;
      const target = link;
      const hydrated = hydratedRef.current;
      pending = false;
      hydratedRef.current = false;
      stopScroll?.();
      const transitions = getTransitions(root);
      const params = measureFinalLayout(transitions, () => {
        const box = getScrollBox(target);
        if (!box) return null;
        const distance = hasTwinInView(root, target)
          ? 0
          : getDistance(box, target);
        const top = box.scrollTop + distance;
        const maxTop = box.scrollHeight - box.clientHeight;
        return { box, top: Math.min(Math.max(top, 0), maxTop), transitions };
      });
      if (!params) return;
      // Before the navigation hydrates, the person can scroll the list, or the
      // browser can restore its position.
      if (hydrated && params.box.scrollTop) return;
      // The person can open a section only to look at its links, so its button
      // stays in place.
      if (mayFollowOpening && isSectionButtonFocused(target, params.box)) {
        return;
      }
      stopScroll = scrollToTop(params);
    };

    // Reports the link before the first paint, without an extra layout, and
    // when the link or the navigation gets or loses its box. A dialog can focus
    // the button of an open section when the navigation shows in it.
    const resizeObserver = new win.ResizeObserver(() => {
      if (!isVisible(root)) {
        pending = true;
        shown = false;
        return;
      }
      reveal(shown);
      shown = true;
    });
    // The first report of a link in a closed section can come only when the
    // section opens, so the navigation reports that it shows.
    resizeObserver.observe(root);

    const update = () => {
      // A current section comes before the current page in it.
      const current = getCurrentLinks(root).at(-1) ?? null;
      if (current === link) return;
      if (link) {
        resizeObserver.unobserve(link);
      }
      link = current;
      pending = true;
      if (link) {
        resizeObserver.observe(link);
      }
    };

    update();

    // Runs before the next frame, so an animation that starts there finds the
    // link in its final place.
    const mutationObserver = new win.MutationObserver((records) => {
      const previous = link;
      update();
      if (link === previous) return;
      hydratedRef.current = false;
      // When a section closes and removes its links, its button can become the
      // current one. The page is the same, so the list stays in place.
      if (
        shown &&
        previous &&
        !previous.isConnected &&
        link?.getAttribute("aria-expanded") === "false"
      ) {
        pending = false;
        return;
      }
      // A section that opens can add its links. A link that was already in the
      // list is current because the page changed.
      const added = records.some(({ addedNodes }) =>
        Array.from(addedNodes).some((node) => node.contains(link)),
      );
      reveal(shown && added);
    });
    mutationObserver.observe(root, {
      subtree: true,
      childList: true,
      attributeFilter: ["aria-current"],
    });

    return () => {
      stopScroll?.();
      resizeObserver.disconnect();
      mutationObserver.disconnect();
    };
  }, [rootRef, enabled]);
}
