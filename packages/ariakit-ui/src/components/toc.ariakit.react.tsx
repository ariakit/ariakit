import * as ak from "@ariakit/react";
import {
  useEvent,
  useMergeRefs,
  useSafeLayoutEffect,
} from "@ariakit/react-utils";
import { getDocument, getWindow, isNode } from "@ariakit/utils";
import type { VariantProps } from "clava";
import { splitProps } from "clava";
import * as React from "react";
import {
  appendOptionalChild,
  createOptionalRender,
  createRender,
  getRenderProps,
} from "../react-utils/create-render.react.ts";
import {
  LandmarkContext,
  useNestedLandmarks,
} from "../react-utils/landmark.react.ts";
import type { NavBarRangeStore } from "../react-utils/use-nav-bar-range.react.ts";
import {
  isViewTransitionAnimation,
  isVisibilityTransition,
  NavBarRangeContext,
  useNavBarRange,
} from "../react-utils/use-nav-bar-range.react.ts";
import {
  toc,
  tocItem,
  tocLabel,
  tocLink,
  tocLinkBar,
  tocLinkGuide,
  tocLinkMarker,
  tocList,
} from "../styles/toc.ts";

// The end of the page slides the activation line to this distance above the
// bottom of the scroll container, so the last heading can still pass it.
const END_LINE_INSET = 4;
// The space kept around the current link when a long list scrolls to it.
const SCROLL_MARGIN = 12;
// The time that a link has to bring its heading into place, in milliseconds.
// Until then, content that loads can also move or replace the heading. The
// longest smooth scrolls of browsers take about 1.5 seconds. The scrollend
// event can't tell that this scroll ended, because an earlier scroll can send
// it.
const LANDING_TIMEOUT = 2000;

// A ref, not an element, so a link that remounts without registering again
// stays current.
interface TocEntry {
  href?: string;
  link: React.RefObject<HTMLElement | null>;
}

interface TocRegistry {
  register: (id: string, entry: TocEntry) => () => void;
}

const TocRegistryContext = React.createContext<TocRegistry | null>(null);
const TocCurrentContext = React.createContext<string | null>(null);
// Whether a `TocItem` already renders the list item around the link.
const TocItemContext = React.createContext(false);
// The guide of the links that don't set their own.
const TocGuideContext = React.createContext<TocLinkProps["guide"]>(undefined);
// Skip markers only when no list, including a custom list, can show them.
const TocMarkersContext = React.createContext(false);

/**
 * The heading that a link leads to, from when the page follows the link until
 * the heading moves away from where the link puts it.
 */
interface TocLanding {
  hash: string;
  /** When the page first showed the heading, or `null` until then. */
  time: number | null;
  /** The heading of the hash, which can change while the page loads. */
  heading: Element | null;
  /** Where the heading came to rest, or `null` on the way there. */
  top: number | null;
}

interface TocSection {
  target: Element;
  top: number;
  // Where a link click puts the heading: the scroll padding of the scroll
  // container plus the scroll margin of the heading.
  base: number;
  // The base line, slid down near the end of the page.
  line: number;
  // How far a link click would scroll, up to the ends of the page.
  distance: number;
  hashed: boolean;
}

interface TocSpyState {
  current: number;
  first: number;
  last: number;
}

/**
 * Returns the id that the hash of a link leads to.
 */
function getTargetId(href?: string) {
  if (!href) return null;
  const index = href.indexOf("#");
  if (index === -1) return null;
  let id = href.slice(index + 1);
  try {
    id = decodeURIComponent(id);
  } catch {
    // Keep a malformed hash as written, like the browser does.
  }
  return id || null;
}

function getTarget(doc: Document, href?: string) {
  const id = getTargetId(href);
  return id ? doc.getElementById(id) : null;
}

function isVisible(element: Element) {
  return element.getClientRects().length > 0;
}

/**
 * Checks whether a link's target is visible. Hidden content can keep its boxes,
 * such as closed details or a panel that collapses with a transition and hides
 * with the `visibility` property.
 */
function isTargetVisible(target: Element) {
  if (typeof target.checkVisibility === "function") {
    return target.checkVisibility({ visibilityProperty: true });
  }
  if (!isVisible(target)) return false;
  return getWindow(target).getComputedStyle(target).visibility === "visible";
}

function isScrollContainer(element: Element) {
  const { overflowY } = getWindow(element).getComputedStyle(element);
  if (!/auto|scroll|overlay/.test(overflowY)) return false;
  // A container that clips another axis also computes a scrollable value here,
  // but only one with overflowing content moves its headings.
  return element.scrollHeight > element.clientHeight + 1;
}

/**
 * Checks whether the body scrolls on its own, which it does only when the root
 * element clips its overflow. Otherwise, the body's overflow moves to the
 * viewport, which is the page.
 */
function isBodyScrollContainer(doc: Document) {
  const root = doc.documentElement;
  const style = getWindow(root).getComputedStyle(root);
  if (style.overflowX === "visible" && style.overflowY === "visible") {
    return false;
  }
  return isScrollContainer(doc.body);
}

/**
 * Returns the nearest scroll container around the element or `null` for the
 * page.
 */
function getScrollContainer(element: Element) {
  const doc = getDocument(element);
  let parent = element.parentElement;
  while (parent && parent !== doc.documentElement) {
    if (parent === doc.body) {
      return isBodyScrollContainer(doc) ? parent : null;
    }
    if (isScrollContainer(parent)) {
      return parent;
    }
    parent = parent.parentElement;
  }
  return null;
}

/**
 * Resolves percentage scroll padding against the container height and scales
 * fixed lengths by the element's zoom.
 */
function getScrollPadding(value: string, height: number, zoom = 1) {
  if (value.endsWith("%")) {
    return (Number.parseFloat(value) / 100) * height;
  }
  return (Number.parseFloat(value) || 0) * zoom;
}

interface GetSectionsParams {
  doc: Document;
  entries: TocEntry[];
  container: HTMLElement | null;
}

/**
 * Measures the headings of the links relative to the top of the scroll
 * container. Missing, hidden and repeated targets have a `null` section.
 */
function getSections({
  doc,
  entries,
  container,
}: GetSectionsParams): TocSectionsResult {
  const win = getWindow(doc);
  const scroller = container ?? doc.scrollingElement ?? doc.documentElement;
  // Rects are in viewport pixels, like the scroll lengths of the page. An
  // element scrolls in its own CSS pixels, which its CSS zoom scales.
  const zoom = container?.currentCSSZoom || 1;
  const viewTop = container
    ? container.getBoundingClientRect().top + container.clientTop * zoom
    : 0;
  const height = container
    ? container.clientHeight
    : doc.documentElement.clientHeight;
  const { scrollTop, scrollHeight, clientHeight } = scroller;
  const maxScroll = scrollHeight - clientHeight;
  const remaining = maxScroll - scrollTop;
  const style = win.getComputedStyle(container ?? doc.documentElement);
  // The scroll padding of the root is in its own CSS pixels, which a zoom on
  // the root scales to the viewport pixels of the page.
  const paddingZoom = container ? 1 : doc.documentElement.currentCSSZoom || 1;
  const padding = getScrollPadding(style.scrollPaddingTop, height, paddingZoom);
  const hashTarget = getTarget(doc, win.location.hash);
  const seen = new Set<Element>();
  const sections = entries.map((entry): TocSection | null => {
    const target = getTarget(doc, entry.href);
    if (!target) return null;
    if (seen.has(target)) return null;
    seen.add(target);
    if (!isTargetVisible(target)) return null;
    const top = (target.getBoundingClientRect().top - viewTop) / zoom;
    // Use the heading's own zoom for scroll margin. It can differ from the
    // container's.
    const targetZoom = (target.currentCSSZoom || 1) / zoom;
    const { scrollMarginTop } = win.getComputedStyle(target);
    const margin = Number.parseFloat(scrollMarginTop) || 0;
    const base = padding + margin * targetZoom;
    const distance = Math.min(remaining, Math.max(-scrollTop, top - base));
    const hashed = target === hashTarget;
    const section = { target, top, base, line: base, distance, hashed };
    if (maxScroll <= 0) return section;
    // Over the last screen of scrolling, the line slides down to the bottom, so
    // short final sections become current in turn.
    const range = Math.max(1, Math.min(height - base, maxScroll));
    const progress = Math.min(1, Math.max(0, 1 - remaining / range));
    section.line = base + (height - END_LINE_INSET - base) * progress;
    return section;
  });
  // The last section ends at the end of the scrollable content.
  const contentEnd = scrollHeight - scrollTop;
  return { sections, contentEnd, height };
}

interface TocSectionsResult {
  sections: (TocSection | null)[];
  contentEnd: number;
  height: number;
}

function getSpyState({ sections, contentEnd, height }: TocSectionsResult) {
  const state: TocSpyState = { current: -1, first: -1, last: -1 };
  let passed = false;
  for (let i = 0; i < sections.length; i++) {
    const section = sections[i];
    if (!section) continue;
    // Use the last heading past its activation line, allowing 1px for
    // fractional scrolling. For a shared row, prefer the hash target, then the
    // first heading.
    if (!passed && section.top <= section.line + 1) {
      const current = sections[state.current];
      const sameRow = current && Math.abs(section.top - current.top) <= 1;
      if (!sameRow || section.hashed) {
        state.current = i;
      }
    } else {
      passed = true;
    }
    // A section ends at the next distinct row. Any overlap between the base
    // line and the bottom counts as visible.
    let bottom = contentEnd;
    for (let j = i + 1; j < sections.length; j++) {
      const next = sections[j];
      if (!next) continue;
      if (Math.abs(next.top - section.top) <= 1) continue;
      bottom = next.top;
      break;
    }
    const amount =
      Math.min(bottom, height) - Math.max(section.top, section.base);
    if (amount > 0.5) {
      if (state.first === -1) {
        state.first = i;
      }
      state.last = i;
    }
  }
  return state;
}

function isSameSpyState(a: TocSpyState, b: TocSpyState) {
  if (a.current !== b.current) return false;
  if (a.first !== b.first) return false;
  return a.last === b.last;
}

/**
 * Returns the nearest scroll container that holds the element but not the
 * headings, so scrolling it never moves the page.
 */
function getOwnScrollBox(element: HTMLElement, headings: Element | null) {
  const doc = getDocument(element);
  let box: HTMLElement | null = element;
  while (box && box !== doc.body && box !== doc.documentElement) {
    if (headings && box.contains(headings)) return null;
    if (isScrollContainer(box)) {
      return box;
    }
    box = box.parentElement;
  }
  return null;
}

/**
 * Searches in the direction of `step` for a heading in a different row. Returns
 * its index or `-1` if there is no match.
 */
function getAdjacentSection(
  sections: (TocSection | null)[],
  index: number,
  step: 1 | -1,
) {
  const section = sections[index];
  if (!section) return -1;
  for (let i = index + step; i >= 0 && i < sections.length; i += step) {
    const other = sections[i];
    if (!other) continue;
    if (Math.abs(other.top - section.top) <= 1) continue;
    return i;
  }
  return -1;
}

/**
 * Returns the last heading index in this row in the direction of `step`.
 */
function getRowEdge(
  sections: (TocSection | null)[],
  index: number,
  step: 1 | -1,
) {
  const section = sections[index];
  if (!section) return index;
  let edge = index;
  for (let i = index + step; i >= 0 && i < sections.length; i += step) {
    const other = sections[i];
    if (!other) continue;
    if (Math.abs(other.top - section.top) > 1) break;
    edge = i;
  }
  return edge;
}

/**
 * Returns the index of the hash target in this row. Falls back to the row's
 * first heading, as `getSpyState` does.
 */
function getRowCurrent(sections: (TocSection | null)[], index: number) {
  const first = getRowEdge(sections, index, -1);
  const last = getRowEdge(sections, index, 1);
  for (let i = first; i <= last; i++) {
    if (sections[i]?.hashed) return i;
  }
  return first;
}

/**
 * Returns how far the travel is along the length, from 0 to 1. With no length
 * to travel, the travel is complete.
 */
function getProgress(travel: number, length: number) {
  if (length <= 0) return 1;
  return Math.min(1, Math.max(0, travel / length));
}

function interpolate(from: number, to: number, progress: number) {
  return from + (to - from) * progress;
}

interface KeepInViewParams {
  box: HTMLElement;
  /** The current link, which stays in view. */
  link: HTMLElement;
  /** Where the rows to bring into view start, in viewport pixels. */
  top: number;
  /** Where the rows to bring into view end, in viewport pixels. */
  bottom: number;
}

/**
 * Scrolls only the list to avoid interrupting smooth page scrolling. Respects
 * scroll padding for sticky labels and gives the current link priority when the
 * rows don't fit.
 */
function keepInView({ box, link, top, bottom }: KeepInViewParams) {
  if (!isVisible(link)) return;
  const win = getWindow(box);
  const style = win.getComputedStyle(box);
  const height = box.clientHeight;
  const marginTop = Math.max(
    SCROLL_MARGIN,
    getScrollPadding(style.scrollPaddingTop, height),
  );
  const marginBottom = Math.max(
    SCROLL_MARGIN,
    getScrollPadding(style.scrollPaddingBottom, height),
  );
  // Rects include the CSS zoom of the box, unlike its scroll position and
  // lengths, so row positions divide by it.
  const zoom = box.currentCSSZoom || 1;
  const boxTop = box.getBoundingClientRect().top + box.clientTop * zoom;
  const linkRect = link.getBoundingClientRect();
  const linkTop = (linkRect.top - boxTop) / zoom;
  const linkBottom = (linkRect.bottom - boxTop) / zoom;
  const rowsTop = Math.min((top - boxTop) / zoom, linkTop);
  const rowsBottom = Math.max((bottom - boxTop) / zoom, linkBottom);
  let delta = 0;
  if (rowsTop < marginTop) {
    delta = rowsTop - marginTop;
  } else if (rowsBottom > height - marginBottom) {
    // The end comes into view only as far as the start stays in view.
    delta = Math.min(rowsTop - marginTop, rowsBottom - height + marginBottom);
  }
  // The rows can start above the current link, so the link stays in view on its
  // own, and its top wins when it doesn't fit.
  delta = Math.max(delta, linkBottom - height + marginBottom);
  delta = Math.min(delta, linkTop - marginTop);
  if (!delta) return;
  // Follow the page frame by frame. Smooth scrolling can outrun the main thread
  // and jump back when restarted from its stale position.
  box.scrollTo({ top: box.scrollTop + delta, behavior: "instant" });
}

function sortEntries(entries: Map<string, TocEntry>) {
  return [...entries].sort(([, a], [, b]) => {
    const linkA = a.link.current;
    const linkB = b.link.current;
    if (!linkA) return 0;
    if (!linkB) return 0;
    const position = linkA.compareDocumentPosition(linkB);
    return position & linkA.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
  });
}

interface TocRangeLinks {
  start: HTMLElement | null;
  end: HTMLElement | null;
}

/**
 * Moves the attributes of the first and the last link whose sections are on
 * screen. The links keep them outside React state, so scrolling doesn't
 * rerender the links.
 */
function markRangeLinks(previous: TocRangeLinks, next: TocRangeLinks) {
  if (previous.start !== next.start) {
    previous.start?.removeAttribute("data-range-start");
    next.start?.setAttribute("data-range-start", "");
  }
  if (previous.end !== next.end) {
    previous.end?.removeAttribute("data-range-end");
    next.end?.setAttribute("data-range-end", "");
  }
}

interface TocEntryChangeEvent {
  navigationType: string | null;
  from: { url: string | null };
}

type TocEntryChangeListener = (
  type: "currententrychange",
  listener: (event: TocEntryChangeEvent) => void,
) => void;

/** The part of the Navigation API in use. TypeScript 5 has no types for it. */
interface TocNavigationWindow {
  // TypeScript 5 refuses `window` for a type that has none of its properties.
  location: Location;
  navigation?: {
    addEventListener: TocEntryChangeListener;
    removeEventListener: TocEntryChangeListener;
  };
}

interface UseTocSpyParams {
  rootRef: React.RefObject<HTMLElement | null>;
  /** The bar range of the navigation, which the sections on screen set. */
  barRange: NavBarRangeStore;
  onCurrentChange?: (href: string | null) => void;
}

/**
 * Tracks the current link in React state and updates the visible range with
 * inline styles so scrolling within a section doesn't rerender the links.
 */
function useTocSpy({ rootRef, barRange, onCurrentChange }: UseTocSpyParams) {
  const [currentId, setCurrentId] = React.useState<string | null>(null);
  // Links that register again restart the effect, which must not report the
  // same current link twice.
  const currentIdRef = React.useRef<string | null>(null);
  const entriesRef = React.useRef(new Map<string, TocEntry>());
  const [version, setVersion] = React.useState(0);
  const landingRef = React.useRef<TocLanding | null>(null);
  // The path of the page that the hash was read for. A client router can keep
  // the table of contents for the next page.
  const pathRef = React.useRef<string | null>(null);
  const rangeLinksRef = React.useRef<TocRangeLinks>({ start: null, end: null });

  const registry = React.useMemo<TocRegistry>(
    () => ({
      register: (id, entry) => {
        entriesRef.current.set(id, entry);
        setVersion((value) => value + 1);
        return () => {
          entriesRef.current.delete(id);
          setVersion((value) => value + 1);
        };
      },
    }),
    [],
  );

  const onChange = useEvent(onCurrentChange);

  useSafeLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const doc = getDocument(root);
    const win = getWindow(root);
    const sorted = sortEntries(entriesRef.current);
    const entries = sorted.map(([, entry]) => entry);
    const ids = sorted.map(([id]) => id);
    const linksPath = win.location.pathname;
    let state: TocSpyState | null = null;
    let container: HTMLElement | null = null;
    let headings: Element | null = null;
    let frame = 0;

    const updateContainer = () => {
      const previous = container;
      headings = null;
      for (const entry of entries) {
        headings = getTarget(doc, entry.href);
        if (headings) break;
      }
      container = headings ? getScrollContainer(headings) : null;
      return container !== previous;
    };

    // The bar covers the rows of the sections on screen. With none, its empty
    // range waits at the first row.
    const applyRange = (spy: TocSpyState) => {
      const rangeLinks = {
        start: entries[spy.first]?.link.current ?? null,
        end: entries[spy.last]?.link.current ?? null,
      };
      markRangeLinks(rangeLinksRef.current, rangeLinks);
      rangeLinksRef.current = rangeLinks;
      const first = ids[spy.first];
      const last = ids[spy.last];
      if (first == null || last == null) {
        barRange.setRange(null);
        return;
      }
      barRange.setRange({ first, last });
    };

    const getRowRect = (index: number) => {
      return entries[index]?.link.current?.getBoundingClientRect();
    };

    // Scroll the list independently. Before the first section, show the top of
    // the list including its label.
    const keepRangeInView = (spy: TocSpyState, result: TocSectionsResult) => {
      // Without headings, no box is known to leave the page alone.
      if (!headings) return;
      const index = Math.max(spy.current, 0);
      const link = entries[index]?.link.current;
      if (!link) return;
      // The box can be the list around the link, the root, or an element around
      // the root.
      const box = getOwnScrollBox(link, headings);
      if (!box) return;
      const { sections, contentEnd, height } = result;
      const linkRect = link.getBoundingClientRect();
      const label = index === 0 ? root.firstElementChild : null;
      const labelTop = label?.getBoundingClientRect().top ?? linkRect.top;
      // Slide the start from the previous row or label to the current row over
      // the section, so crossing a heading doesn't jump a whole row.
      let top = Math.min(labelTop, linkRect.top);
      const current = sections[spy.current];
      if (current) {
        // The rows start where they ended in the previous row, at the heading
        // that was current there.
        const previousIndex = getAdjacentSection(sections, spy.current, -1);
        const previous = getRowCurrent(sections, previousIndex);
        const next = sections[getAdjacentSection(sections, spy.current, 1)];
        const from = getRowRect(previous)?.top ?? top;
        // Match getSpyState's 1px tolerance at the next heading's own
        // activation line, which can differ due to scroll margins.
        const travel = current.line + 1 - current.top;
        const remaining = next
          ? next.top - next.line - 1
          : contentEnd - current.line - 1;
        const progress = getProgress(travel, travel + remaining);
        top = interpolate(from, linkRect.top, progress);
      }
      // The rows end at the last section on screen, and slide to the row of the
      // next section as it comes from the bottom.
      let bottom = linkRect.bottom;
      const last = sections[spy.last];
      const lastRect = getRowRect(spy.last);
      if (last && lastRect) {
        // The headings of the next row come on screen together, so the rows
        // slide to the last one.
        const afterIndex = getAdjacentSection(sections, spy.last, 1);
        const after = sections[afterIndex];
        const afterRect = getRowRect(getRowEdge(sections, afterIndex, 1));
        bottom = lastRect.bottom;
        if (after && afterRect) {
          const length = after.top - last.top;
          const progress = getProgress(height - last.top, length);
          bottom = interpolate(lastRect.bottom, afterRect.bottom, progress);
        }
      }
      keepInView({ box, link, top, bottom });
    };

    const setLanding = (hash: string) => {
      const landing = { hash, time: null, heading: null, top: null };
      landingRef.current = hash ? landing : null;
    };

    // Where a link puts its heading near the end of the page, the activation
    // line is past later headings, so the linked heading stays current until it
    // moves away. Scrolling back there by hand doesn't count.
    const applyLanding = (
      spy: TocSpyState,
      { sections }: TocSectionsResult,
    ) => {
      // The page loads with its hash only once. Later, it can have scrolled
      // away from the heading.
      const { pathname, hash } = win.location;
      if (pathRef.current !== pathname) {
        pathRef.current = pathname;
        setLanding(hash);
      }
      const landing = landingRef.current;
      if (!landing) return;
      const heading = getTarget(doc, landing.hash);
      const index = sections.findIndex((item) => item?.target === heading);
      const section = sections[index];
      // The heading or its link can still be on its way. One that goes away
      // ends the landing, because the page can move before it comes back.
      if (!section && landing.top != null) {
        landingRef.current = null;
        return;
      }
      const now = win.performance.now();
      if (heading) {
        landing.time ??= now;
      }
      // A client router can show the heading long after it changes the URL.
      if (landing.time == null) return;
      const loading = now - landing.time < LANDING_TIMEOUT;
      // While the page loads, the heading can move or give way to another one.
      if (heading !== landing.heading) {
        landing.heading = heading;
        landing.top = null;
      }
      // After that, a heading that isn't in place yet is too late, also when it
      // comes from another article.
      if (landing.top == null && !loading) {
        landingRef.current = null;
        return;
      }
      if (!section) return;
      // Content that loads with the page can move the heading while it stays
      // where the link puts it. Later, only its last place then counts, because
      // the last headings all share the end of the page.
      if (loading && Math.abs(section.distance) <= 1) {
        landing.top = section.top;
      }
      if (landing.top == null) {
        // On the way down, the line passes later headings before the linked
        // heading gets to its place.
        if (section.distance > 0) {
          spy.current = Math.min(spy.current, index);
        }
        return;
      }
      if (Math.abs(section.top - landing.top) <= 1) {
        spy.current = index;
      } else {
        landingRef.current = null;
      }
    };

    // With `follow`, the list follows the headings even when the state stays
    // the same, which keeps it moving with the page.
    const update = (follow: boolean) => {
      const result = getSections({ doc, entries, container });
      const next = getSpyState(result);
      applyLanding(next, result);
      const changed = !state || !isSameSpyState(state, next);
      if (changed) {
        state = next;
        applyRange(next);
      }
      if (changed || follow) {
        keepRangeInView(next, result);
      }
      if (!changed) return;
      const id = ids[next.current] ?? null;
      if (id === currentIdRef.current) return;
      currentIdRef.current = id;
      setCurrentId(id);
      onChange(entries[next.current]?.href ?? null);
    };

    let follow = false;

    const scheduleUpdate = () => {
      if (frame) return;
      frame = win.requestAnimationFrame(() => {
        frame = 0;
        const shouldFollow = follow;
        follow = false;
        observeContent();
        update(shouldFollow);
      });
    };

    const scheduleFollow = () => {
      follow = true;
      scheduleUpdate();
    };

    // Only scrolling that moves the headings moves the list, so a long list
    // still scrolls by hand.
    const onScroll = (event: Event) => {
      const { target } = event;
      // Event targets can come from another realm, which this check allows.
      if (isNode(target) && headings && target.contains(headings)) {
        follow = true;
      }
      scheduleUpdate();
    };

    // Loading or wrapping can move headings without scrolling or make a
    // different ancestor overflow and become the scroll container.
    const contentObserver = new win.ResizeObserver(() => {
      if (updateContainer()) {
        refresh();
        return;
      }
      scheduleUpdate();
    });

    let observedScroller: Element | null = null;
    let observedParent: Element | null = null;

    // Observing an element from a resize callback reports a resize loop error,
    // so callbacks leave this to the next frame.
    const observeContent = () => {
      // The box of a scroll container keeps its size while its content grows,
      // so its children and the parent of the headings report the growth.
      const scroller = container ?? doc.body;
      const parent = headings?.parentElement ?? null;
      if (scroller === observedScroller && parent === observedParent) return;
      observedScroller = scroller;
      observedParent = parent;
      contentObserver.disconnect();
      contentObserver.observe(scroller);
      for (const child of scroller.children) {
        contentObserver.observe(child);
      }
      if (parent) {
        contentObserver.observe(parent);
      }
    };

    // Hidden headings or lists have no scroll container until they appear.
    // Reapply state on resize to bring the rows into view. The bar range
    // remeasures itself first.
    const refresh = () => {
      updateContainer();
      state = null;
      update(true);
      scheduleUpdate();
    };

    refresh();

    const observer = new win.ResizeObserver(refresh);
    observer.observe(root);
    const lists = new Set<Element>();
    for (const entry of entries) {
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

    // Opening dialogs and popovers can transform headings without resizing
    // them. Remeasure after ancestor animations, as the bar range does.
    const onAnimationEnd = (event: Event) => {
      const { target } = event;
      if (target === root) return;
      if (isVisibilityTransition(event)) return;
      if (isViewTransitionAnimation(event)) return;
      // Event targets can come from another realm, which this check allows.
      if (!isNode(target)) return;
      if (!target.contains(root)) return;
      refresh();
    };

    // A dialog or a filter can push a history entry that keeps the hash or
    // drops it, and Back can return to the same hash. None of them follows a
    // link. A link to the same hash replaces the entry, and one to "#" also
    // sends a popstate event.
    let keepsLanding = false;

    const onNavigate = () => {
      const { hash } = win.location;
      const id = getTargetId(hash);
      const linked =
        !!id && entries.some(({ href }) => getTargetId(href) === id);
      if (keepsLanding) {
        keepsLanding = false;
      } else if (linked || landingRef.current?.top == null) {
        // The heading and its link can both show after the URL changes. Other
        // links, such as footnotes, can keep the page where it is, so a heading
        // in place stays current.
        setLanding(hash);
      }
      scheduleUpdate();
    };

    // The popstate event of the same navigation comes after this one.
    const onEntryChange = (event: TocEntryChangeEvent) => {
      const { navigationType, from } = event;
      const { hash } = win.location;
      const sameHash = !!from.url && new URL(from.url).hash === hash;
      if (navigationType === "push") {
        keepsLanding = sameHash || !hash;
        onNavigate();
      } else {
        keepsLanding = sameHash && navigationType === "traverse";
      }
    };

    // Scroll events don't bubble, so a capturing listener on the document hears
    // the page and any scroll container.
    doc.addEventListener("scroll", onScroll, {
      capture: true,
      passive: true,
    });
    doc.addEventListener("transitionend", onAnimationEnd, true);
    doc.addEventListener("animationend", onAnimationEnd, true);
    win.addEventListener("resize", scheduleFollow);
    // The browser sends popstate for each link that it follows on this page,
    // also when the URL already has the hash, but not for a click that is
    // canceled or opens another window. Client routers push a URL without that
    // event. The hashchange event of the same link can come after its heading
    // is in place, and would start again.
    win.addEventListener("popstate", onNavigate);
    const { navigation }: TocNavigationWindow = win;
    navigation?.addEventListener("currententrychange", onEntryChange);

    return () => {
      win.cancelAnimationFrame(frame);
      observer.disconnect();
      contentObserver.disconnect();
      doc.removeEventListener("scroll", onScroll, { capture: true });
      doc.removeEventListener("transitionend", onAnimationEnd, true);
      doc.removeEventListener("animationend", onAnimationEnd, true);
      win.removeEventListener("resize", scheduleFollow);
      win.removeEventListener("popstate", onNavigate);
      navigation?.removeEventListener("currententrychange", onEntryChange);
      // On Back, the URL changes long before a client router shows the page, so
      // the links of that page read its hash again.
      if (win.location.pathname !== linksPath) {
        pathRef.current = null;
      }
    };
  }, [rootRef, barRange, version, onChange]);

  return { registry, currentId };
}

export interface TocProps
  extends
    ak.RoleProps<"nav">,
    // Map ordered to $ordered. Bend the guide at each level, space single-line
    // rows by $gap and align markers to the first line. Visible sections set
    // the bar range.
    Omit<
      VariantProps<typeof toc>,
      "$ordered" | "$branch" | "$itemGap" | "$baseGap" | "$markerSpan"
    > {
  /**
   * A visible title above the rows, as content or `TocLabel` props. It names
   * the landmark unless `aria-label` or `aria-labelledby` is set.
   */
  label?: React.ReactNode | TocLabelProps;
  /**
   * The list that holds the rows, as an element or `TocList` props. Defaults to
   * a `TocList` containing the children, or an ordered one with `ordered`. Set
   * `false` to render the root list in the children.
   */
  list?: React.ReactElement | TocListProps | false;
  /**
   * Custom guide element or `TocLinkGuide` props, such as an edge color, a line
   * style, or the radius of the curves, for the guide pieces of all links. A
   * link can set its own `guide`. `$guide` sets the shape of the bends and
   * whether the guide shows. The lines of `$guide="tree"` have no pieces.
   */
  guide?: React.ReactElement | TocLinkGuideProps;
  /**
   * Whether a bar on the guide covers the rows whose sections are on screen.
   * Set `false` when another element shows them. It can find the first and the
   * last of these rows by the `data-range-start` and `data-range-end`
   * attributes of their links. Defaults to `true`.
   */
  bar?: boolean;
  /**
   * Whether the table of contents renders a `nav` landmark. When omitted, it
   * does unless an ancestor `Nav` or a `ShellSidebar` with `landmark="nav"`
   * already renders one, in which case it renders a `div`. A name from `label`,
   * `aria-label`, or `aria-labelledby` keeps the landmark. Set `false` where
   * that ancestor is outside this React tree, such as in an Astro island.
   */
  landmark?: boolean;
  /**
   * Renders the root list as an `ol` and numbers its top-level rows with
   * markers on the guide, unless `$marker` sets another marker. Nested lists
   * stay unnumbered, unless a `TocList` sets its own marker with `ordered` or
   * `$marker`.
   */
  ordered?: boolean;
  /**
   * Called with the `href` of the new current link, or `null` when no heading
   * has reached the activation line yet.
   */
  onCurrentChange?: (href: string | null) => void;
}

/**
 * A table of contents for the headings of a page. Its links stay native, and
 * the link of the section being read gets `aria-current="location"`: the last
 * heading above the activation line, which is the scroll padding of the scroll
 * container plus the scroll margin of the heading. A clicked link stays current
 * until its heading moves away from where the click puts it. A bar on the guide
 * covers the rows whose sections are on screen, and the links of the first and
 * the last of these rows get `data-range-start` and `data-range-end`. The
 * scroll container is the nearest one around the first heading, or the page.
 * @example
 * <Toc label="On this page">
 *   <TocLink href="#overview">Overview</TocLink>
 *   <TocItem>
 *     <TocLink href="#usage">Usage</TocLink>
 *     <TocList>
 *       <TocLink href="#basic">Basic example</TocLink>
 *     </TocList>
 *   </TocItem>
 * </Toc>
 * @example
 * <Toc label="Chapters" ordered>
 *   <TocLink href="#basics">Basics</TocLink>
 *   <TocLink href="#data">Working with data</TocLink>
 * </Toc>
 * @example
 * <Toc label="On this page" $indent={4} guide={{ $radius: 1 }}>
 *   <TocLink href="#overview">Overview</TocLink>
 *   <TocLink href="#usage">Usage</TocLink>
 * </Toc>
 */
export function Toc({
  label,
  list,
  guide,
  bar = true,
  landmark,
  ordered,
  onCurrentChange,
  children,
  ...props
}: TocProps) {
  const [variantProps, rest] = splitProps(props, toc);
  const rootRef = React.useRef<HTMLElement>(null);
  const ref = useMergeRefs(rootRef, rest.ref);
  // The bar range measures its pieces before the spy sets the first range.
  // Nothing draws a bar before that range, so the bar grows to it.
  const barRange = useNavBarRange({ rootRef, growFirstRange: true });
  const { registry, currentId } = useTocSpy({
    rootRef,
    barRange,
    onCurrentChange,
  });
  const defaultLabelId = React.useId();
  const labelElement = createOptionalRender(TocLabel, label, {
    id: defaultLabelId,
  });
  const labelId: string | undefined = labelElement?.props.id;
  const landmarks = React.useContext(LandmarkContext);
  const named =
    rest["aria-label"] != null ||
    rest["aria-labelledby"] != null ||
    labelElement != null;
  const isLandmark = landmark ?? (!landmarks.navigation || named);
  const nestedLandmarks = useNestedLandmarks(landmarks, {
    navigation: isLandmark,
  });
  const tocProps = { ...variantProps, $ordered: !!ordered };
  // Custom lists can set markers outside this context, even with list={false}.
  // Render the markers and let CSS decide visibility.
  const customList =
    list === false || (React.isValidElement(list) && list.type !== TocList);
  const markers = customList || toc.getVariants(tocProps).$marker !== "none";
  return (
    <LandmarkContext.Provider value={nestedLandmarks}>
      <TocRegistryContext.Provider value={registry}>
        <TocCurrentContext.Provider value={currentId}>
          <TocGuideContext.Provider value={guide}>
            <TocMarkersContext.Provider value={markers}>
              <NavBarRangeContext.Provider value={bar ? barRange : null}>
                <ak.Role.nav
                  // A render prop from the caller still decides the element.
                  render={isLandmark ? undefined : <div />}
                  aria-labelledby={
                    isLandmark && rest["aria-label"] == null
                      ? labelId
                      : undefined
                  }
                  {...toc.jsx(tocProps)}
                  {...rest}
                  ref={ref}
                >
                  {labelElement}
                  {list === false
                    ? children
                    : createRender(TocList, list, {
                        children,
                        render: ordered ? <ol /> : undefined,
                      })}
                </ak.Role.nav>
              </NavBarRangeContext.Provider>
            </TocMarkersContext.Provider>
          </TocGuideContext.Provider>
        </TocCurrentContext.Provider>
      </TocRegistryContext.Provider>
    </LandmarkContext.Provider>
  );
}

export interface TocLabelProps
  extends ak.RoleProps<"div">, VariantProps<typeof tocLabel> {}

/**
 * The visible title of a `Toc`, lined up with the text of the top-level rows.
 * The `label` prop of `Toc` creates one and names the landmark with it.
 * @example
 * <Toc label={<TocLabel $uppercase>On this page</TocLabel>}>
 *   <TocLink href="#overview">Overview</TocLink>
 * </Toc>
 */
export function TocLabel(props: TocLabelProps) {
  const [variantProps, rest] = splitProps(props, tocLabel);
  return <ak.Role.div {...tocLabel.jsx(variantProps)} {...rest} />;
}

export interface TocListProps
  extends ak.RoleProps<"ul">, VariantProps<typeof tocList> {
  /**
   * Renders a nested list as an `ol` and numbers its rows with markers on the
   * guide, unless `$marker` sets another marker. The numbers start at one in
   * each list. For the root list, set `ordered` on `Toc` instead, which also
   * widens the gutter of the label.
   */
  ordered?: boolean;
}

/**
 * A list of table of contents rows. Put one in a `TocItem` for nested rows.
 * `Toc` creates the root list. Render an `ol` with `render={<ol />}`.
 * @example
 * <Toc label="On this page">
 *   <TocItem>
 *     <TocLink href="#usage">Usage</TocLink>
 *     <TocList>
 *       <TocLink href="#basic">Basic example</TocLink>
 *     </TocList>
 *   </TocItem>
 * </Toc>
 * @example
 * <Toc label="On this page">
 *   <TocItem>
 *     <TocLink href="#steps">Steps</TocLink>
 *     <TocList ordered>
 *       <TocLink href="#install">Install</TocLink>
 *       <TocLink href="#configure">Configure</TocLink>
 *     </TocList>
 *   </TocItem>
 * </Toc>
 * @example
 * <Toc label="On this page">
 *   <TocItem>
 *     <TocLink href="#examples">Examples</TocLink>
 *     <TocList $marker="bullet">
 *       <TocLink href="#basic">Basic</TocLink>
 *       <TocLink href="#nested">Nested</TocLink>
 *     </TocList>
 *   </TocItem>
 * </Toc>
 */
export function TocList({ ordered, ...props }: TocListProps) {
  const [variantProps, rest] = splitProps(props, tocList);
  const $marker = variantProps.$marker ?? (ordered ? "counter" : "none");
  // A list with a marker turns the markers on for its own links. A nested list
  // without one can still hide the markers of its links, which CSS decides.
  const markers = React.useContext(TocMarkersContext) || $marker !== "none";
  return (
    <TocMarkersContext.Provider value={markers}>
      {/* Links in a new level render their own list items again. */}
      <TocItemContext.Provider value={false}>
        <ak.Role.ul
          render={ordered ? <ol /> : undefined}
          {...tocList.jsx({ ...variantProps, $marker })}
          {...rest}
        />
      </TocItemContext.Provider>
    </TocMarkersContext.Provider>
  );
}

export interface TocItemProps
  extends ak.RoleProps<"li">, VariantProps<typeof tocItem> {}

/**
 * A list item that holds a `TocLink` and the `TocList` of its nested rows. The
 * link inside renders without its own list item. The row after the item bends
 * out of its nested rows, so render the item with its `TocList`. Set `$deepEnd`
 * when the nested rows end with another `TocItem`.
 * @example
 * <Toc label="On this page">
 *   <TocItem>
 *     <TocLink href="#usage">Usage</TocLink>
 *     <TocList>
 *       <TocLink href="#basic">Basic example</TocLink>
 *     </TocList>
 *   </TocItem>
 * </Toc>
 */
export function TocItem(props: TocItemProps) {
  const [variantProps, rest] = splitProps(props, tocItem);
  return (
    <TocItemContext.Provider value={true}>
      <ak.Role.li {...tocItem.jsx(variantProps)} {...rest} />
    </TocItemContext.Provider>
  );
}

// The marker of a link takes no props, so its classes resolve once.
const tocLinkMarkerProps = tocLinkMarker.jsx();

export interface TocLinkProps
  extends ak.RoleProps<"a">, VariantProps<typeof tocLink> {
  /**
   * Custom list item element or props around the link. Defaults to an `li`,
   * unless the link is in a `TocItem`, which renders the list item itself. Set
   * `false` for a custom wrapper. All other props, including `ref` and
   * `render`, belong to the anchor.
   */
  item?: React.ReactElement | ak.RoleProps<"li"> | false;
  /**
   * Custom guide element or `TocLinkGuide` props, such as an edge color or a
   * line style, for the guide piece of this link. Defaults to the `guide` of
   * the table of contents.
   */
  guide?: React.ReactElement | TocLinkGuideProps;
}

/**
 * A link to a heading on the page. `Toc` marks it with
 * `aria-current="location"` while its section is being read. The guide and bar
 * pieces, and the marker, which only a list with markers shows, render after
 * the children and stay hidden from assistive technology.
 * @example
 * <Toc label="On this page">
 *   <TocLink href="#overview">Overview</TocLink>
 * </Toc>
 * @example
 * <Toc label="On this page">
 *   <TocLink href="#usage" $selectedInk={100} $selectedBold>
 *     Usage
 *   </TocLink>
 * </Toc>
 */
export function TocLink({ item, guide, ...props }: TocLinkProps) {
  const [variantProps, rest] = splitProps(props, tocLink);
  const id = React.useId();
  const registry = React.useContext(TocRegistryContext);
  // A table of contents without a bar provides no range.
  const barRange = React.useContext(NavBarRangeContext);
  const hasBar = !!barRange;
  const currentId = React.useContext(TocCurrentContext);
  const inItem = React.useContext(TocItemContext);
  const contextGuide = React.useContext(TocGuideContext);
  const markers = React.useContext(TocMarkersContext);
  const guideProps = guide ?? contextGuide;
  const linkRef = React.useRef<HTMLAnchorElement>(null);
  const barRef = React.useRef<HTMLSpanElement>(null);
  const markerRef = React.useRef<HTMLSpanElement>(null);
  const ref = useMergeRefs(linkRef, rest.ref);
  const { href } = rest;

  // Share an id so the spy can map headings to bar pieces. Registration starts
  // observing the marker, so register again when it appears or disappears.
  useSafeLayoutEffect(() => {
    if (!barRange) return;
    return barRange.register(id, {
      link: linkRef,
      bar: barRef,
      marker: markerRef,
    });
  }, [barRange, id, markers]);

  useSafeLayoutEffect(() => {
    if (!registry) return;
    return registry.register(id, { href, link: linkRef });
  }, [registry, id, href]);

  // Append pieces to preserve slot sibling selectors. Reuse them across
  // current-link changes so React can skip them. Omit unused markers to avoid
  // restyling hidden elements.
  const pieces = React.useMemo(
    () => (
      <>
        {createRender(TocLinkGuide, guideProps)}
        {hasBar && (
          <span
            aria-hidden
            ref={barRef}
            // The bar covers the guide, so its curves take the same radius.
            {...tocLinkBar.jsx({
              $radius: getRenderProps<TocLinkGuideProps>(guideProps)?.$radius,
            })}
          />
        )}
        {markers && (
          <span aria-hidden ref={markerRef} {...tocLinkMarkerProps} />
        )}
      </>
    ),
    [guideProps, hasBar, markers],
  );
  const link = (
    <ak.Role.a
      aria-current={currentId === id ? "location" : undefined}
      {...tocLink.jsx(variantProps)}
      {...rest}
      ref={ref}
    >
      {appendOptionalChild(rest.children, pieces)}
    </ak.Role.a>
  );
  if (item === false) {
    return link;
  }
  if (item == null && inItem) {
    return link;
  }
  return createRender(ak.Role.li, item, { children: link });
}

export interface TocLinkGuideProps
  extends
    React.ComponentProps<"span">,
    // The `$guide` variant of the table of contents sets the shape of the
    // bends for the guide and the bar.
    Omit<VariantProps<typeof tocLinkGuide>, "$bend"> {}

/**
 * Guide piece created by `TocLink`. It draws the bend from the previous row and
 * the line along its own row, and stays hidden from assistive technology. The
 * `guide` prop of `Toc` and `TocLink` passes props to it.
 * @example
 * <Toc label="On this page" guide={<TocLinkGuide $line="dashed" />}>
 *   <TocLink href="#overview">Overview</TocLink>
 * </Toc>
 */
export function TocLinkGuide(props: TocLinkGuideProps) {
  const [variantProps, rest] = splitProps(props, tocLinkGuide);
  return <span aria-hidden {...tocLinkGuide.jsx(variantProps)} {...rest} />;
}
