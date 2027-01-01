import { getWindow } from "@ariakit/utils";
import * as React from "react";
import { getElementScale } from "../utils/element-scale.ts";

type NavBarRef = React.RefObject<HTMLElement | null>;

export interface NavBarTravelStore {
  /**
   * Makes a bar the bar of a current link, and returns a function that undoes
   * it.
   */
  addCurrent: (bar: NavBarRef) => () => void;
}

/**
 * The bar travel of the navigation around a link, when its style component has
 * one. The bars of current links register in it.
 */
export const NavBarTravelContext =
  React.createContext<NavBarTravelStore | null>(null);

// In these modes, the bar of the new current link shows at once.
const offQuery = "(forced-colors: active), (prefers-reduced-motion: reduce)";

interface NavBarPlace {
  x: number;
  y: number;
  width: number;
  height: number;
}

function isSamePlace(a: NavBarPlace, b: NavBarPlace) {
  if (a.x !== b.x) return false;
  if (a.y !== b.y) return false;
  if (a.width !== b.width) return false;
  return a.height === b.height;
}

/**
 * Measures the bar from the origin of the root's scrollable content so
 * scrolling doesn't move the target. Returns `null` for a bar without a box.
 */
function getPlace(root: HTMLElement, bar: HTMLElement): NavBarPlace | null {
  if (!bar.getClientRects().length) return null;
  // Rects include CSS zoom and transforms, such as on an enlarged preview,
  // unlike the lengths that place the bar that travels in CSS.
  const scale = getElementScale(root);
  const rootRect = root.getBoundingClientRect();
  const rect = bar.getBoundingClientRect();
  return {
    x:
      (rect.left - rootRect.left) / scale.x - root.clientLeft + root.scrollLeft,
    y: (rect.top - rootRect.top) / scale.y - root.clientTop + root.scrollTop,
    width: rect.width / scale.x,
    height: rect.height / scale.y,
  };
}

/**
 * Counts only `auto` and `scroll` so the bar can travel through the temporary
 * clipping of an opening disclosure.
 */
function isScrollOverflow(value: string) {
  return value === "auto" || value === "scroll";
}

function isScrollArea(view: Window, element: HTMLElement) {
  const { overflowX, overflowY } = view.getComputedStyle(element);
  if (isScrollOverflow(overflowY)) {
    if (element.scrollHeight > element.clientHeight) return true;
  }
  if (!isScrollOverflow(overflowX)) return false;
  return element.scrollWidth > element.clientWidth;
}

/**
 * Checks whether a scroll area inside the root clips the target. The root can
 * clip the traveling bar itself, but a nested scroll area can't.
 */
function isClipped(root: HTMLElement, bar: HTMLElement) {
  const view = getWindow(root);
  const rect = bar.getBoundingClientRect();
  let element = bar.parentElement;
  while (element && element !== root) {
    if (isScrollArea(view, element)) {
      const area = element.getBoundingClientRect();
      // Half a pixel absorbs the rounding of fractional layouts.
      if (rect.top < area.top - 0.5) return true;
      if (rect.bottom > area.bottom + 0.5) return true;
      if (rect.left < area.left - 0.5) return true;
      if (rect.right > area.right + 0.5) return true;
    }
    element = element.parentElement;
  }
  return false;
}

/**
 * Temporarily shows an inactive bar to measure it and restores its display
 * before paint. Returns `null` for a clipped target.
 */
function getHiddenPlace(root: HTMLElement, bar: HTMLElement) {
  const { display } = bar.style;
  bar.style.display = "block";
  const place = isClipped(root, bar) ? null : getPlace(root, bar);
  bar.style.display = display;
  return place;
}

// The traveling bar is the navigation's ::after pseudo-element.
const travelerProperties = [
  "--glider-x",
  "--glider-y",
  "--glider-width",
  "--glider-height",
  "--nav-bar-traveler-color",
  "--nav-bar-traveler-radius",
];

/**
 * Checks the root's `::after` animations. The subtree includes transitions on
 * this pseudo-element.
 */
function isTraveling(root: HTMLElement) {
  return root.getAnimations({ subtree: true }).some((animation) => {
    const { effect } = animation;
    if (!effect) return false;
    // Only a keyframe effect has a target. The check also takes an effect from
    // another realm.
    if (!("target" in effect)) return false;
    if (!("pseudoElement" in effect)) return false;
    if (effect.target !== root) return false;
    return effect.pseudoElement === "::after";
  });
}

export interface UseNavBarTravelParams {
  /**
   * The navigation element, with the `nav` style recipe. Its `::after`
   * pseudo-element is the bar that travels.
   */
  rootRef: React.RefObject<HTMLElement | null>;
}

function createNavBarTravel({ rootRef }: UseNavBarTravelParams) {
  const currents = new Set<NavBarRef>();
  let previous: HTMLElement | null = null;
  // Keep the destination hidden until the transition ends.
  let target: HTMLElement | null = null;
  let place: NavBarPlace | null = null;
  let cancelFrame: (() => void) | null = null;
  let removeEndListener: (() => void) | null = null;
  let scheduled = false;

  // Skip unchanged positions to avoid restyling the navigation every frame.
  const moveTo = (root: HTMLElement, next: NavBarPlace) => {
    if (place && isSamePlace(place, next)) return;
    place = next;
    root.style.setProperty("--glider-x", `${next.x}px`);
    root.style.setProperty("--glider-y", `${next.y}px`);
    root.style.setProperty("--glider-width", `${next.width}px`);
    root.style.setProperty("--glider-height", `${next.height}px`);
  };

  const finish = () => {
    cancelFrame?.();
    cancelFrame = null;
    removeEndListener?.();
    removeEndListener = null;
    target?.style.removeProperty("visibility");
    target = null;
    place = null;
    const root = rootRef.current;
    if (!root) return;
    root.removeAttribute("data-bar-traveling");
    for (const property of travelerProperties) {
      root.style.removeProperty(property);
    }
  };

  // Retarget each frame if layout moves the destination, as when a disclosure
  // opens. Return whether travel continues.
  const turn = () => {
    const root = rootRef.current;
    if (!root) return false;
    if (!target) return false;
    // Scrolling can clip the destination mid-transition. Stop and show the
    // actual bar inside its scroll area.
    if (isClipped(root, target)) return false;
    const next = getPlace(root, target);
    if (!next) return false;
    moveTo(root, next);
    // Reading the animations applies the new place first, so a transition that
    // it starts is in the list.
    return isTraveling(root);
  };

  const follow = (view: Window) => {
    const id = view.requestAnimationFrame(() => {
      cancelFrame = null;
      if (!turn()) {
        finish();
        return;
      }
      follow(view);
    });
    cancelFrame = () => view.cancelAnimationFrame(id);
  };

  // Finish before the final frame paints. A frame later Safari would flash the
  // bar at its starting position.
  const listenToEnd = (root: HTMLElement) => {
    if (removeEndListener) return;
    const onTransitionEnd = (event: TransitionEvent) => {
      if (event.target !== root) return;
      if (event.pseudoElement !== "::after") return;
      if (turn()) return;
      finish();
    };
    root.addEventListener("transitionend", onTransitionEnd);
    removeEndListener = () => {
      root.removeEventListener("transitionend", onTransitionEnd);
    };
  };

  const getTravel = (bar?: HTMLElement | null) => {
    const root = rootRef.current;
    if (!bar) return null;
    if (!root) return null;
    const view = getWindow(root);
    if (view.matchMedia(offQuery).matches) return null;
    if (isClipped(root, bar)) return null;
    const to = getPlace(root, bar);
    if (!to) return null;
    return { root, view, to };
  };

  const update = () => {
    scheduled = false;
    const [current] = currents;
    const bar = currents.size === 1 ? current?.current : null;
    const from = previous;
    previous = bar ?? null;
    if (bar && bar === target) return;
    // Check for a distinct, connected starting bar before measuring. Initial
    // and returning links appear immediately unless redirecting an active
    // transition.
    if (bar && !target) {
      if (!from?.isConnected) return;
      if (from === bar) return;
    }
    const travel = getTravel(bar);
    if (!bar || !travel) {
      finish();
      return;
    }
    const { root, view, to } = travel;
    const { backgroundColor, borderRadius } = view.getComputedStyle(bar);
    if (target) {
      // Redirect from the current position. CSS now hides the previous target
      // because its link is no longer current.
      target.style.removeProperty("visibility");
      cancelFrame?.();
    } else {
      if (!from) return;
      const start = getHiddenPlace(root, from);
      if (!start) return;
      root.setAttribute("data-bar-instant", "");
      moveTo(root, start);
      root.setAttribute("data-bar-traveling", "");
      // Reading a style applies the place before the transition comes back.
      view.getComputedStyle(root, "::after").getPropertyValue("--glider-x");
      root.removeAttribute("data-bar-instant");
    }
    root.style.setProperty("--nav-bar-traveler-color", backgroundColor);
    root.style.setProperty("--nav-bar-traveler-radius", borderRadius);
    // A hidden bar keeps its box, which each frame of the travel measures.
    bar.style.visibility = "hidden";
    const turning = !!target;
    target = bar;
    listenToEnd(root);
    if (turning) {
      moveTo(root, to);
      follow(view);
      return;
    }
    // Paint the starting position before moving so a slow first frame doesn't
    // consume the start of the transition.
    const id = view.requestAnimationFrame(() => follow(view));
    cancelFrame = () => view.cancelAnimationFrame(id);
  };

  // Wait for both the old link to unregister and the new one to register in the
  // same update.
  const scheduleUpdate = () => {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(update);
  };

  const store: NavBarTravelStore = {
    addCurrent: (bar) => {
      currents.add(bar);
      scheduleUpdate();
      return () => {
        currents.delete(bar);
        scheduleUpdate();
      };
    },
  };
  return store;
}

/**
 * Moves a copy of the bar from the last current link of a navigation to the new
 * one, for bars that each link draws by itself. The copy is the `::after`
 * pseudo-element of the navigation, which the `nav` style recipe styles, so the
 * navigation gets no extra child. It shows only during the travel: the bar of
 * the new current link stays hidden until the copy arrives, and then shows in
 * its place. With forced colors or reduced motion, the bars change at once.
 * They also change at once when a scroll area in the navigation hides the old
 * or the new bar. Provide the returned store with `NavBarTravelContext`, so the
 * bars of the current links register in it.
 * @example
 * const barTravel = useNavBarTravel({ rootRef });
 * <NavBarTravelContext.Provider value={barTravel}>
 *   <nav ref={rootRef} {...nav.jsx()} />
 * </NavBarTravelContext.Provider>
 */
export function useNavBarTravel({ rootRef }: UseNavBarTravelParams) {
  return React.useMemo(() => createNavBarTravel({ rootRef }), [rootRef]);
}
