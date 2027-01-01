import { useSafeLayoutEffect } from "@ariakit/react-utils";
import { getDocument, getWindow, isNode } from "@ariakit/utils";
import * as React from "react";
import { getElementScale } from "../utils/element-scale.ts";
import { isVisible } from "../utils/scroll-container.ts";

/**
 * The elements of a link that the bar range measures. Refs, not elements, so
 * pieces that remount without registering again stay current.
 */
export interface NavBarRangeEntry {
  link: React.RefObject<HTMLElement | null>;
  /** The bar piece on the guide of the link. */
  bar: React.RefObject<HTMLElement | null>;
  /** The marker of the link, which CSS can hide. */
  marker: React.RefObject<HTMLElement | null>;
}

/** The links that the bar covers, by the ids they registered with. */
export interface NavBarRange {
  first: string;
  last: string;
}

export interface NavBarRangeStore {
  /** Registers the pieces of a link, and returns a function that removes it. */
  register: (id: string, entry: NavBarRangeEntry) => () => void;
  /**
   * Covers the links from `first` to `last`. With `null`, the empty range waits
   * at the first link.
   */
  setRange: (range: NavBarRange | null) => void;
  /**
   * Removes the measured range, so CSS draws the bar of each current link
   * again, as before the first range. The next range appears at once.
   */
  clearRange: () => void;
}

/**
 * The bar range of the navigation around a link, when its style component sets
 * one. Links register their pieces in it.
 */
export const NavBarRangeContext = React.createContext<NavBarRangeStore | null>(
  null,
);

interface NavBarRow {
  top: number;
  bottom: number;
}

interface NavBarShownRange {
  start: string;
  end: string;
}

interface NavBarMarkerRow extends NavBarRow {
  element: HTMLElement;
}

/**
 * Whether an animation end event comes from a visibility transition, which
 * doesn't move or resize anything. A shell sidebar column ends one with its
 * width, so a navigation in it would measure its pieces again for nothing.
 */
export function isVisibilityTransition(event: Event) {
  return "propertyName" in event && event.propertyName === "visibility";
}

/**
 * Whether an animation end event comes from a pseudo-element of a view
 * transition. The browser fires these on the root element, around every
 * navigation, but they move pictures of the page, not the page. A transition
 * that moves many pictures ends many animations at once, so a navigation would
 * measure its pieces again for each of them.
 */
export function isViewTransitionAnimation(event: Event) {
  if (!("pseudoElement" in event)) return false;
  const { pseudoElement } = event;
  if (typeof pseudoElement !== "string") return false;
  return pseudoElement.startsWith("::view-transition");
}

// A piece with this inline duration takes a new range at once.
const INSTANT_DURATION = "0s";

/**
 * Reads the bar's current range from a visible piece that glides. During a
 * glide, the bar can still be on its way to the target range.
 */
function updateShownRange(
  entries: Map<string, NavBarRangeEntry>,
  shownRangeRef: React.RefObject<NavBarShownRange | null>,
) {
  if (!shownRangeRef.current) return;
  for (const [, entry] of entries) {
    const bar = entry.bar.current;
    if (!bar?.isConnected) continue;
    if (bar.style.transitionDuration === INSTANT_DURATION) continue;
    // Newly registered pieces without a measured range still rely on their
    // local CSS range.
    if (!bar.style.getPropertyValue("--nav-bar-start")) continue;
    if (!isVisible(bar)) continue;
    const style = getWindow(bar).getComputedStyle(bar);
    const start = style.getPropertyValue("--nav-bar-start");
    const end = style.getPropertyValue("--nav-bar-end");
    if (!start) continue;
    if (!end) continue;
    shownRangeRef.current = { start, end };
    return;
  }
}

/** Returns the link's marker, or `null` if it has none or CSS hides it. */
function getVisibleMarker(entry: NavBarRangeEntry) {
  const marker = entry.marker.current;
  if (!marker) return null;
  if (!isVisible(marker)) return null;
  return marker;
}

export interface UseNavBarRangeParams {
  /** The navigation element, which is the origin of the range. */
  rootRef: React.RefObject<HTMLElement | null>;
  /**
   * Grows the first range from no length at its start, so the bar doesn't show
   * at once. Use it when nothing draws a bar before the first range, as in a
   * table of contents, whose range comes from a script. Defaults to `false`.
   */
  growFirstRange?: boolean;
}

/**
 * Measures the bar pieces on the guide of a navigation, so its style component
 * can cover a range of links with one bar. It keeps the range in the inline
 * styles of the pieces and of the markers, so a new range re-renders nothing.
 * Provide the returned store with `NavBarRangeContext`, so the links register
 * their pieces, and set the range with `setRange`. Until the first range, and
 * after `clearRange`, CSS draws the bar of each current link. The first range
 * shows at once, or grows from its start with `growFirstRange`. When the pieces
 * change, such as with the links of another page, the bar glides from its last
 * range to the range of the new pieces.
 * @example
 * const barRange = useNavBarRange({ rootRef });
 * barRange.setRange({ first, last });
 * <NavBarRangeContext.Provider value={barRange}>
 *   <nav ref={rootRef} />
 * </NavBarRangeContext.Provider>
 */
export function useNavBarRange({
  rootRef,
  growFirstRange = false,
}: UseNavBarRangeParams) {
  const entriesRef = React.useRef(new Map<string, NavBarRangeEntry>());
  const firstRangeRef = React.useRef<"waiting" | "collapsed" | "shown">(
    "waiting",
  );
  // No range is known before the owner sets the first one, or after it clears
  // the range.
  const rangeRef = React.useRef<NavBarRange | null | undefined>(undefined);
  // The range that the pieces show, which outlives the pieces.
  const shownRangeRef = React.useRef<NavBarShownRange | null>(null);
  const applyRef = React.useRef<(() => void) | null>(null);
  const [version, setVersion] = React.useState(0);

  const store = React.useMemo<NavBarRangeStore>(
    () => ({
      register: (id, entry) => {
        // Let new pieces join a glide at its current position.
        updateShownRange(entriesRef.current, shownRangeRef);
        entriesRef.current.set(id, entry);
        setVersion((value) => value + 1);
        return () => {
          // The pieces are still in the document here.
          updateShownRange(entriesRef.current, shownRangeRef);
          entriesRef.current.delete(id);
          setVersion((value) => value + 1);
        };
      },
      setRange: (range) => {
        rangeRef.current = range;
        applyRef.current?.();
      },
      clearRange: () => {
        rangeRef.current = undefined;
        // The next range shows at once, even when no pieces apply this clear.
        shownRangeRef.current = null;
        applyRef.current?.();
      },
    }),
    [],
  );

  useSafeLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const doc = getDocument(root);
    const win = getWindow(root);
    const entries = [...entriesRef.current];
    if (!entries.length) return;
    let rows = new Map<string, NavBarRow>();
    let markers: NavBarMarkerRow[] = [];
    // Keep each piece's top with its range because the CSS fallback uses local
    // coordinates.
    let barTops = new Map<HTMLElement, number>();
    // The space that the pieces of each link can draw in.
    let extents = new Map<string, NavBarRow>();
    let firstRow: NavBarRow | null = null;
    let ready = false;
    let lastRange = shownRangeRef.current;
    let glideFrame = 0;
    // Whether the links changed during a glide, which every piece then
    // finishes, so the new pieces show the same range as the others.
    let resumesGlide = false;

    // Measure from the root's content origin so page and root scrolling don't
    // change positions.
    const measure = () => {
      // Rects include CSS zoom and transforms, such as on an enlarged preview,
      // unlike the lengths the pieces compare in CSS.
      const scale = getElementScale(root).y;
      const rootRect = root.getBoundingClientRect();
      const originTop =
        rootRect.top + (root.clientTop - root.scrollTop) * scale;
      const getOffset = (y: number) => (y - originTop) / scale;
      rows = new Map();
      markers = [];
      barTops = new Map();
      extents = new Map();
      firstRow = null;
      for (const [id, entry] of entries) {
        const link = entry.link.current;
        const bar = entry.bar.current;
        const marker = getVisibleMarker(entry);
        const markerRect = marker?.getBoundingClientRect();
        const markerRow = markerRect && {
          top: getOffset(markerRect.top),
          bottom: getOffset(markerRect.bottom),
        };
        if (marker && markerRow) {
          markers.push({ ...markerRow, element: marker });
          // The bar also passes the marker of a link with its bar off the
          // guide.
          extents.set(id, markerRow);
        }
        if (!link) continue;
        if (!bar) continue;
        if (!isVisible(bar)) continue;
        const linkRect = link.getBoundingClientRect();
        const barRect = bar.getBoundingClientRect();
        barTops.set(bar, getOffset(barRect.top));
        extents.set(id, {
          top: getOffset(Math.min(linkRect.top, barRect.top)),
          bottom: getOffset(Math.max(linkRect.bottom, barRect.bottom)),
        });
        // Use the same inset at both ends of a row to cover the line along the
        // links and the bends between them.
        const joint = linkRect.bottom - barRect.bottom;
        // Stop at a marker so the bar doesn't show past the shorter gap around
        // a dot.
        const row = markerRow ?? {
          top: getOffset(linkRect.top + joint),
          bottom: getOffset(barRect.bottom),
        };
        rows.set(id, row);
        if (!firstRow || row.top < firstRow.top) {
          firstRow = row;
        }
      }
    };

    const getRange = () => {
      const range = rangeRef.current;
      if (range === undefined) return null;
      if (!firstRow) return null;
      // With no link to cover, the empty range waits at the first row.
      if (!range) return { start: firstRow.top, end: firstRow.top };
      const start = rows.get(range.first)?.top ?? firstRow.top;
      const end = rows.get(range.last)?.bottom ?? start;
      return { start, end };
    };

    const getPieces = () => {
      const bars = entries.map(([, entry]) => entry.bar.current);
      const elements = markers.map((marker) => marker.element);
      return [...bars, ...elements].filter((piece) => piece != null);
    };

    // Applies the range of pieces without a transition. The marker highlight
    // inherits duration but animates on its own pseudo-element, which needs a
    // separate read.
    const flushRange = (pieces: HTMLElement[]) => {
      for (const piece of pieces) {
        win.getComputedStyle(piece).getPropertyValue("--nav-bar-start");
        const highlight = win.getComputedStyle(piece, "::after");
        highlight.getPropertyValue("--nav-bar-start");
      }
    };

    // Lets only the pieces that the bar passes on its way to the next range
    // animate, because each frame of a glide restyles every piece that does.
    const prepareGlide = (next: NavBarShownRange) => {
      const last = shownRangeRef.current;
      if (!last) return;
      if (last.start === next.start && last.end === next.end) return;
      updateShownRange(entriesRef.current, shownRangeRef);
      const current = shownRangeRef.current ?? last;
      const values = [current.start, current.end, next.start, next.end];
      const positions = values.map((value) => Number.parseFloat(value));
      const top = Math.min(...positions);
      const bottom = Math.max(...positions);
      const moving = current.start !== last.start || current.end !== last.end;
      const joining: HTMLElement[] = [];
      for (const [id, entry] of entries) {
        const extent = extents.get(id);
        const passes = !!extent && extent.bottom > top && extent.top < bottom;
        for (const piece of [entry.bar.current, entry.marker.current]) {
          if (!piece) continue;
          if (!passes) {
            piece.style.transitionDuration = INSTANT_DURATION;
            continue;
          }
          if (piece.style.transitionDuration !== INSTANT_DURATION) continue;
          if (moving) {
            piece.style.setProperty("--nav-bar-start", current.start);
            piece.style.setProperty("--nav-bar-end", current.end);
          }
          joining.push(piece);
        }
      }
      if (moving) {
        flushRange(joining);
      }
      for (const piece of joining) {
        piece.style.transitionDuration = "";
      }
    };

    // Revert to each piece's local CSS range. Disable transitions until the
    // next measurement so bends don't flash between unrelated ranges.
    const clear = () => {
      lastRange = null;
      shownRangeRef.current = null;
      for (const piece of getPieces()) {
        piece.style.transitionDuration = INSTANT_DURATION;
        piece.style.removeProperty("--nav-bar-start");
        piece.style.removeProperty("--nav-bar-end");
        piece.style.removeProperty("--nav-bar-top");
      }
    };

    const apply = () => {
      if (rangeRef.current === undefined) {
        clear();
        ready = false;
        return;
      }
      const range = getRange();
      // A hidden navigation has no range. When it shows again, its range
      // appears at once.
      if (!range) {
        ready = false;
        lastRange = null;
        shownRangeRef.current = null;
        return;
      }
      // Keep the first range collapsed through every update in this frame so
      // growth starts on the next one.
      if (growFirstRange && firstRangeRef.current === "waiting") {
        firstRangeRef.current = "collapsed";
        win.requestAnimationFrame(() => {
          firstRangeRef.current = "shown";
          applyRef.current?.();
        });
      }
      const collapsed = growFirstRange && firstRangeRef.current === "collapsed";
      const start = `${range.start}px`;
      const end = collapsed ? start : `${range.end}px`;
      // Set range and top only on the pieces that animate to avoid restyling
      // every row.
      const pieces = getPieces();
      const setRange = ({ start, end }: NavBarShownRange) => {
        shownRangeRef.current = { start, end };
        for (const [, entry] of entries) {
          const bar = entry.bar.current;
          if (!bar) continue;
          bar.style.setProperty("--nav-bar-start", start);
          bar.style.setProperty("--nav-bar-end", end);
          const top = barTops.get(bar);
          if (top == null) continue;
          bar.style.setProperty("--nav-bar-top", `${top}px`);
        }
        // The highlight of a marker reads the whole range, so it follows the
        // bar as the range glides.
        for (const { element, top } of markers) {
          element.style.setProperty("--nav-bar-start", start);
          element.style.setProperty("--nav-bar-end", end);
          element.style.setProperty("--nav-bar-top", `${top}px`);
        }
      };
      if (ready) {
        // The bar waits at the last range until its glide starts.
        if (glideFrame) return;
        if (!resumesGlide) {
          prepareGlide({ start, end });
        }
        resumesGlide = false;
        setRange({ start, end });
        return;
      }
      ready = true;
      // Flush the range before restoring transitions.
      for (const piece of pieces) {
        piece.style.transitionDuration = INSTANT_DURATION;
      }
      // Start new pieces at the last visible range.
      const startRange = lastRange;
      lastRange = null;
      setRange(startRange ?? { start, end });
      flushRange(pieces);
      for (const piece of pieces) {
        piece.style.transitionDuration = "";
      }
      if (!startRange) return;
      resumesGlide = startRange.start !== start || startRange.end !== end;
      // Paint the starting position before moving so a slow first frame doesn't
      // consume the start of the glide.
      glideFrame = win.requestAnimationFrame(() => {
        glideFrame = win.requestAnimationFrame(() => {
          glideFrame = 0;
          applyRef.current?.();
        });
      });
    };

    const refresh = () => {
      measure();
      apply();
    };

    refresh();
    applyRef.current = apply;

    const observer = new win.ResizeObserver(refresh);
    observer.observe(root);
    const lists = new Set<Element>();
    for (const [, entry] of entries) {
      // CSS can show a marker without resizing its row.
      const marker = entry.marker.current;
      if (marker) {
        observer.observe(marker);
      }
      const link = entry.link.current;
      if (!link) continue;
      observer.observe(link);
      const list = link.parentElement?.parentElement;
      if (list) {
        lists.add(list);
      }
    }
    for (const list of lists) {
      observer.observe(list);
    }

    // A dialog or popover can scale the navigation with a transform without
    // firing a resize event. Remeasure when the ancestor animation ends.
    const onAnimationEnd = (event: Event) => {
      const { target } = event;
      if (target === root) return;
      if (isVisibilityTransition(event)) return;
      if (isViewTransitionAnimation(event)) return;
      // Event targets can come from another realm, which this check allows.
      if (!isNode(target)) return;
      if (!target.contains(root)) return;
      ready = false;
      refresh();
    };

    doc.addEventListener("transitionend", onAnimationEnd, true);
    doc.addEventListener("animationend", onAnimationEnd, true);
    // Late fonts can rewrap labels without resizing the list.
    void doc.fonts.ready.then(() => {
      if (!root.isConnected) return;
      if (applyRef.current !== apply) return;
      refresh();
    });

    return () => {
      applyRef.current = null;
      win.cancelAnimationFrame(glideFrame);
      observer.disconnect();
      doc.removeEventListener("transitionend", onAnimationEnd, true);
      doc.removeEventListener("animationend", onAnimationEnd, true);
    };
  }, [rootRef, growFirstRange, version]);

  return store;
}
