/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { APP_NAVIGATION_ID, APP_TOC_ID } from "#app/lib/app.ts";
import {
  getViewTransitionEnd,
  trackViewTransition,
} from "#app/lib/view-transition.ts";

// The code sidebar of a page with a gallery. The "Get code" button of a tile
// opens it: the tiles become rows, and each row shows its code beside its
// preview, so the code scrolls with the page. The page shell renders without
// hydration, so the sidebar is a state of the page that attributes set, and
// code-sidebar.css lays out each state. Each card island renders the code of
// its own row in the cell of the row, which preview-card.astro renders.

interface CodeSidebarState {
  open: boolean;
  /**
   * The ids of the rows whose code renders. While the sidebar is closed, the
   * rows near a button that someone points at or focuses get their code in
   * their hidden cells, which the browser skips, so the sidebar can open with
   * it. Once the sidebar is open, a row gets its code when it's in view or
   * comes near the screen. The rows lose their code as the sidebar closes.
   */
  panels: ReadonlySet<string>;
}

const initialState: CodeSidebarState = { open: false, panels: new Set() };

let state = initialState;
const listeners = new Set<() => void>();

function setState(nextState: Partial<CodeSidebarState>) {
  state = { ...state, ...nextState };
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Returns a value of the state of the code sidebar, and renders again when it
 * changes. The cards of a page are separate islands, which share this state.
 */
export function useCodeSidebar<T>(selector: (state: CodeSidebarState) => T) {
  return useSyncExternalStore(
    subscribe,
    () => selector(state),
    () => selector(initialState),
  );
}

function addPanels(ids: string[]) {
  const newIds = ids.filter((id) => !state.panels.has(id));
  if (!newIds.length) return;
  setState({ panels: new Set([...state.panels, ...newIds]) });
}

// Each code block takes tens of milliseconds to render and style the first
// time, so the rows get their code one at a time, each on a frame of its own.
// The queue starts once the code module loads, so the rows don't render their
// code at once when it comes, and waits while the sidebar opens, so the motion
// doesn't drop frames.
let queue: string[] = [];
let queueFrame = 0;
let codeReady = false;
let revealing = false;

// Starts to load the code of a row, by the id of the row, and resolves once its
// file has loaded or failed. The card of each row registers one once it
// hydrates.
const preparers = new Map<string, () => Promise<unknown>>();

/**
 * Registers how a row starts to load its code, so its file can load while it
 * waits in the queue. Returns a function that removes it.
 */
export function registerCodeRow(id: string, prepare: () => Promise<unknown>) {
  preparers.set(id, prepare);
  return () => {
    if (preparers.get(id) !== prepare) return;
    preparers.delete(id);
  };
}

// The rows near the last button that someone pointed at or focused.
let nearIds: string[] = [];

/**
 * Renders the code of a row and of the rows near it, which show beside it once
 * the sidebar opens from it, in their hidden cells, so the sidebar opens with
 * their code. A row renders its code once its file has loaded, so the code
 * renders once. The button of a row calls it on a sign of intent, such as a
 * pointer over it. The code of the rows near an earlier button goes.
 */
export function prepareCodeRows(row: HTMLElement) {
  if (session) return;
  // The layout moves under the pointer while the sidebar closes, and the code
  // would render during the motion, which would drop its frames.
  if (getViewTransitionEnd()) return;
  const main = getMain(row);
  if (!main) return;
  // The hidden code lays out as it shows once the sidebar opens.
  syncWide(main);
  const rows = getRows(main);
  const index = rows.indexOf(row);
  if (index < 0) return;
  // A row is at least as tall as the code, so the row that opens the sidebar
  // shows beside the next one or two, or the one before it.
  const before = rows[index - 1];
  const after = rows.slice(index + 1, index + 3);
  const ids = getIds([row, ...after, ...(before ? [before] : [])]);
  nearIds = ids;
  const kept = [...state.panels].filter((id) => ids.includes(id));
  if (kept.length < state.panels.size) {
    setState({ panels: new Set(kept) });
  }
  queue = queue.filter((id) => ids.includes(id));
  for (const id of ids) {
    if (state.panels.has(id)) continue;
    void preparers
      .get(id)?.()
      .then(() => {
        if (session) return;
        if (!nearIds.includes(id)) return;
        queuePanels([id]);
      });
  }
}

/**
 * Lets the browser style and lay out the code that a row renders while the
 * sidebar is closed, on one frame, in its cell without height. The cell then
 * skips its code again, which keeps its styles and its layout, so the code
 * shows at once when the sidebar opens. See code-sidebar.css.
 */
function warmCell(id: string) {
  const row = document.getElementById(id);
  const cell = row?.querySelector(":scope > [data-code-cell]");
  if (!cell) return;
  cell.setAttribute("data-code-warm", "");
  requestAnimationFrame(() => cell.removeAttribute("data-code-warm"));
}

function runQueue() {
  if (queueFrame) return;
  if (!codeReady) return;
  if (revealing) return;
  const next = () => {
    queueFrame = 0;
    const id = queue.shift();
    if (!id) return;
    addPanels([id]);
    if (!session) {
      warmCell(id);
    }
    queueFrame = requestAnimationFrame(next);
  };
  queueFrame = requestAnimationFrame(next);
}

/**
 * Gives rows their code, one row on each frame, in the order of the list. The
 * rows go after the rows already in the queue, or before them when `first` is
 * true. The files of new rows start to load at once.
 */
function queuePanels(ids: string[], first = false) {
  const newIds = ids.filter((id) => !state.panels.has(id));
  for (const id of newIds) {
    if (queue.includes(id)) continue;
    void preparers.get(id)?.();
  }
  if (first) {
    queue = [...newIds, ...queue.filter((id) => !newIds.includes(id))];
  } else {
    queue = [...queue, ...newIds.filter((id) => !queue.includes(id))];
  }
  runQueue();
}

/** Takes rows out of the queue, such as the rows far from the screen. */
function unqueuePanels(ids: ReadonlySet<string>) {
  if (!ids.size) return;
  queue = queue.filter((id) => !ids.has(id));
}

function setRevealing(value: boolean) {
  revealing = value;
  if (value) {
    cancelAnimationFrame(queueFrame);
    queueFrame = 0;
    return;
  }
  runQueue();
}

function clearQueue() {
  cancelAnimationFrame(queueFrame);
  queueFrame = 0;
  queue = [];
  revealing = false;
}

/**
 * Lets the rows render their code. Call it once the code module has loaded.
 */
export function setCodeSidebarReady() {
  codeReady = true;
  runQueue();
}

function getMain(element: Element) {
  return element.closest<HTMLElement>("[data-code-sidebar]");
}

/**
 * Copies whether the page shell has room for the content of main beside the
 * sidebar, which code-sidebar.css computes on main, to the attribute that its
 * rules select. A style query of the value would style the examples again on
 * each toggle of the theme panel that changes it. See code-sidebar.css.
 */
function syncWide(main: HTMLElement) {
  const wide = getComputedStyle(main).getPropertyValue("--code-wide").trim();
  main.toggleAttribute("data-code-wide", wide === "1");
}

/** Returns the rows of the gallery in main, which have a cell for code. */
function getRows(main: HTMLElement) {
  return [...main.querySelectorAll("[data-code-cell]")].flatMap((cell) => {
    const row = cell.parentElement;
    return row ? row : [];
  });
}

function getIds(rows: HTMLElement[]) {
  return rows.map(({ id }) => id);
}

/** Returns the bottom of the top ruler, which sticks under the header. */
function getHeaderBottom() {
  const ruler = document.querySelector('[data-app-ruler="top"]');
  return ruler?.getBoundingClientRect().bottom ?? 0;
}

/**
 * Returns whether the code of a row covers all of the Get code button of its
 * card, as where the sidebar covers the page. A card whose button shows in part
 * stays, as a strip beside the code. The rows share their columns.
 */
function isCardCovered(row: Element) {
  const toggle = row.querySelector("[data-code-toggle]");
  const cell = row.querySelector("[data-code-cell]");
  if (!toggle) return false;
  if (!cell) return false;
  const toggleBox = toggle.getBoundingClientRect();
  const cellBox = cell.getBoundingClientRect();
  return toggleBox.left >= cellBox.left && toggleBox.right <= cellBox.right;
}

/**
 * Moves the focus from an element of a row that a change of width hid to the
 * control in its place: the close button of the code where the code covers the
 * card, or the Get code button where the close button of the code hides.
 */
function keepRowFocus(focused: Element | null) {
  if (!focused) return;
  if (focused.checkVisibility()) return;
  const part = focused.closest("[data-tile-card], [data-code-cell]");
  const row = part?.parentElement;
  if (!row) return;
  const close = row.querySelector<HTMLElement>(
    "[data-code-cell] [data-code-sidebar-close]",
  );
  const toggle = row.querySelector<HTMLElement>("[data-code-toggle]");
  const target = [close, toggle].find((element) => element?.checkVisibility());
  target?.focus({ preventScroll: true });
}

function getRowsInView(main: HTMLElement) {
  const headerBottom = getHeaderBottom();
  return getRows(main).filter((row) => isOnScreen(row, headerBottom));
}

/** Returns the first row below the header. */
function getTopRow(main: HTMLElement) {
  const headerBottom = getHeaderBottom();
  return getRows(main).find((row) => {
    return row.getBoundingClientRect().bottom > headerBottom;
  });
}

/**
 * Reads the time of the shell, in milliseconds, from the rail of the sidebar.
 * Reduced motion makes it zero. See code-sidebar.css.
 */
function getShellTime(rail: Element) {
  const time = getComputedStyle(rail).getPropertyValue("--code-time").trim();
  const value = Number.parseFloat(time);
  if (Number.isNaN(value)) return 0;
  return time.endsWith("ms") ? value : value * 1000;
}

// The motion answers a press, so it starts at its full speed and slows down at
// its end, and moves on its first frames. The ease of the shell starts slowly,
// which reads as a delay after the press.
const MOTION_EASE = "cubic-bezier(0, 0, 0.2, 1)";

/**
 * Returns the ids of the rows in view, with the row first when it's in view, so
 * it gets its code first.
 */
function getIdsInView(main: HTMLElement, row: HTMLElement) {
  const ids = getIds(getRowsInView(main));
  if (!ids.includes(row.id)) return ids;
  return [row.id, ...ids.filter((id) => id !== row.id)];
}

interface GetRowsAroundParams {
  anchor: HTMLElement;
  headerBottom: number;
}

/**
 * Returns how many rows before and after a row can show on the screen once the
 * sidebar opens, with the row at its place. A row is at least as tall as the
 * code with its fewest lines, which the gallery grid has.
 */
function getRowsAround({ anchor, headerBottom }: GetRowsAroundParams) {
  const grid = anchor.parentElement;
  const value = grid
    ? getComputedStyle(grid).getPropertyValue("--code-panel-height")
    : "";
  const height = Number.parseFloat(value);
  if (!height) return { before: 2, after: 2 };
  const { top } = anchor.getBoundingClientRect();
  const before = Math.ceil(Math.max(0, top - headerBottom) / height);
  const after = Math.ceil(Math.max(0, window.innerHeight - top) / height) - 1;
  return { before, after: Math.max(0, after) };
}

/**
 * Opens or closes a sidebar of the page shell for the code sidebar, as the
 * layout script does, without saving it as the choice of the person.
 */
function setSidebarOpen(panel: HTMLElement | null, open: boolean) {
  if (!panel) return;
  panel.toggleAttribute("data-open", open);
  const selector = `[data-shell-toggle][aria-controls="${panel.id}"]`;
  for (const toggle of document.querySelectorAll(selector)) {
    toggle.setAttribute("aria-expanded", String(open));
  }
}

let stopKeepInPlace = () => {};

interface KeepInPlaceParams {
  element: Element;
  /** The top of the element on the screen. */
  top: number;
  /** Returns whether the layout can still move, such as while code renders. */
  busy?: () => boolean;
  /**
   * The end of a view transition. The page doesn't move under its pictures, so
   * the corrections on each frame start once it ends.
   */
  after?: Promise<unknown>;
}

/**
 * Keeps an element at its place on the screen while the layout moves after a
 * change. It corrects the scroll at once, so the next paint shows the element
 * in place, and on each frame until the layout settles, and `busy` returns
 * false. A scroll of the person, such as with the wheel or the keyboard, stops
 * it.
 */
function keepInPlace({ element, top, busy, after }: KeepInPlaceParams) {
  stopKeepInPlace();
  const root = document.documentElement;
  // The scroll anchoring of the browser would move the page too.
  root.style.overflowAnchor = "none";
  let frame = 0;
  let stopped = false;
  // The scroll position that the last correction left.
  let scrollY = window.scrollY;
  const correct = () => {
    const delta = element.getBoundingClientRect().top - top;
    if (Math.abs(delta) < 0.5) return false;
    window.scrollBy({ top: delta, behavior: "instant" });
    scrollY = window.scrollY;
    return true;
  };
  // Scroll events come before the frame callbacks, so a scroll of the person
  // stops the corrections before they undo it.
  const onScroll = () => {
    if (Math.abs(window.scrollY - scrollY) < 1) return;
    stop();
  };
  const stop = () => {
    stopped = true;
    cancelAnimationFrame(frame);
    root.style.removeProperty("overflow-anchor");
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("wheel", stop);
    window.removeEventListener("touchmove", stop);
    stopKeepInPlace = () => {};
  };
  stopKeepInPlace = stop;
  correct();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("wheel", stop, { passive: true });
  window.addEventListener("touchmove", stop, { passive: true });
  const loop = () => {
    if (stopped) return;
    correct();
    const start = performance.now();
    let stillFrames = 0;
    const step = () => {
      stillFrames = correct() ? 0 : stillFrames + 1;
      const elapsed = performance.now() - start;
      // The frames of the examples take their new size a few frames after the
      // layout changes. After that, the layout has settled once the element
      // stays in place for a few frames.
      const settled = elapsed > 400 && stillFrames > 3 && !busy?.();
      if (settled || elapsed > 3000) {
        stop();
        return;
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };
  if (!after) {
    loop();
    return;
  }
  void after.finally(loop);
}

interface MoveTarget {
  main: HTMLElement;
  /** Whether the sidebar opens, or else closes. */
  opening: boolean;
  /** The row that stays at its place on the screen. */
  anchor: HTMLElement;
  /** The panel of the site navigation, when it shows on one side. */
  navigation: HTMLElement | null;
  /** The panel of the table of contents, when it shows before an opening. */
  toc: HTMLElement | null;
}

interface MoveParams extends MoveTarget {
  /** Changes the page to its layout on the other side. */
  update: () => void;
  onFinish: () => void;
}

// The elements that the last motion named, and its id, so a motion that starts
// over another one takes their names away.
let moveNames = new Set<HTMLElement>();
let moveId = 0;

// The values of a motion that code-sidebar.css reads, such as its time. The
// values go on the view transition, which only its pictures inherit. On the
// root, the whole page would inherit them, and take a new style. The sheet
// keeps them between motions, and changes only with them, since a change of a
// style sheet styles the whole page again in Safari and Firefox. A press of the
// button writes them, so the first motion of a page doesn't wait for it.
let motionSheet: CSSStyleSheet | null = null;
let motionText = "";

// How far into the motion its first frame shows, in milliseconds: about a frame
// on a screen at 60Hz.
const MOTION_LEAD = 16;

interface MotionStyles {
  time: number;
  ease: string;
  /** The bottom of the top ruler, where the pictures start. */
  top: number;
}

/**
 * Sets the values of a motion. The view transition doesn't change them, since a
 * change of a style sheet in it would style the page again in Safari.
 */
function writeMotion({ time, ease, top }: MotionStyles) {
  // The first frame of a view transition shows the pictures as they start, like
  // the page before it, so the motion starts a frame in, and moves on its first
  // frame.
  const text = `:root::view-transition {
    --code-motion-time: ${time}ms;
    --code-motion-ease: ${ease};
    --code-motion-delay: -${MOTION_LEAD}ms;
    --code-motion-top: ${top}px;
  }`;
  if (text === motionText) return;
  if (!motionSheet) {
    motionSheet = new CSSStyleSheet();
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, motionSheet];
  }
  motionSheet.replaceSync(text);
  motionText = text;
}

/**
 * Sets a property of the inline style of an element, unless it has the value
 * already, so the element isn't styled again.
 */
function setStyle(element: HTMLElement, property: string, value: string) {
  if (element.style.getPropertyValue(property) === value) return;
  element.style.setProperty(property, value);
}

function setName({ element, name, kind }: Part) {
  setStyle(element, "view-transition-name", name);
  setStyle(element, "view-transition-class", kind);
  moveNames.add(element);
}

function clearName(element: HTMLElement) {
  element.style.removeProperty("view-transition-name");
  element.style.removeProperty("view-transition-class");
}

/**
 * Names the parts of a motion, and takes the names of the other parts of the
 * last one away. The parts that have their names already don't change, so the
 * page isn't styled again.
 */
function nameParts(parts: Part[]) {
  const elements = new Set(parts.map(({ element }) => element));
  for (const element of moveNames) {
    if (elements.has(element)) continue;
    clearName(element);
  }
  moveNames = new Set();
  parts.forEach(setName);
}

function clearNames() {
  for (const element of moveNames) {
    clearName(element);
  }
  moveNames = new Set();
}

function clearMotion() {
  clearNames();
  document.documentElement.removeAttribute("data-code-motion");
}

/** Returns whether an element shows on the screen below the header. */
function isOnScreen(element: Element, headerBottom: number) {
  const { top, bottom } = element.getBoundingClientRect();
  return bottom > headerBottom && top < window.innerHeight;
}

/**
 * Gives the rail of the sidebar the part of main on the screen below the
 * header, so its picture covers the column there and nothing more. Returns
 * whether that part has a height. See code-sidebar.css.
 */
function fitRail(main: HTMLElement, rail: HTMLElement, headerBottom: number) {
  const { top, bottom } = main.getBoundingClientRect();
  const start = Math.max(top, headerBottom);
  // The rail ends at the bottom ruler, at the end of main.
  const ruler = main.querySelector(':scope > [data-app-ruler="bottom"]');
  const railBottom = ruler?.getBoundingClientRect().top ?? bottom;
  const end = Math.min(railBottom, window.innerHeight);
  if (end <= start) return false;
  setStyle(rail, "--code-rail-top", `${start - top}px`);
  setStyle(rail, "--code-rail-height", `${end - start}px`);
  return true;
}

function unfitRail(rail: HTMLElement) {
  rail.style.removeProperty("--code-rail-top");
  rail.style.removeProperty("--code-rail-height");
}

interface Part {
  element: HTMLElement;
  name: string;
  kind: string;
}

/**
 * Returns the parts of a card that move, so the content of each part keeps its
 * place in its moving box: the title from the start, the buttons from the end,
 * and the example from the center. The box of the card moves only while it
 * shows the ring of an active card, which the motion draws on the box. The page
 * under the pictures shows the surface of each card in its new place.
 */
function getCardParts(row: HTMLElement, index: number) {
  const tile = row.querySelector<HTMLElement>("[data-preview-tile]");
  if (!tile) return [];
  const parts: Part[] = [];
  const ring = tile.querySelector(":scope > [data-preview-ring]");
  if (ring?.hasAttribute("data-active")) {
    parts.push({
      element: tile,
      name: `code-card-${index}`,
      kind: "code-ring",
    });
  }
  const bar = tile.querySelector<HTMLElement>(":scope > [data-tile-bar]");
  const barParts = bar ? [...bar.children] : [];
  barParts.forEach((part, partIndex) => {
    if (!(part instanceof HTMLElement)) return;
    // The buttons end the bar.
    const end = partIndex === barParts.length - 1;
    const name = `code-card-${index}-${partIndex}`;
    parts.push({ element: part, name, kind: end ? "code-end" : "code-start" });
  });
  const stage = tile.querySelector<HTMLElement>(
    ":scope > [data-preview-stage]",
  );
  if (stage) {
    const name = `code-card-${index}-stage`;
    parts.push({ element: stage, name, kind: "code-center" });
  }
  return parts;
}

interface Card {
  row: HTMLElement;
  /** Whether the card shows on the screen in the old layout. */
  onScreen: boolean;
  parts: Part[];
}

interface GetSidebarPartsParams {
  main: HTMLElement;
  rail: HTMLElement;
  rows: HTMLElement[];
  headerBottom: number;
  /** The classes of the parts that slide to the end of the screen. */
  toEnd: string;
}

/**
 * Returns the parts of the sidebar on the screen: the cells of the rows on the
 * screen, which slide with the rail, and the rail, which covers the rest of the
 * column on the screen. The parts measure themselves before they take names, so
 * the names don't style the page again before it measures.
 */
function getSidebarParts({
  main,
  rail,
  rows,
  headerBottom,
  toEnd,
}: GetSidebarPartsParams) {
  const parts: Part[] = rows.flatMap((row, index) => {
    if (!isOnScreen(row, headerBottom)) return [];
    const cell = row.querySelector<HTMLElement>(":scope > [data-code-cell]");
    if (!cell) return [];
    return { element: cell, name: `code-cell-${index}`, kind: toEnd };
  });
  if (fitRail(main, rail, headerBottom)) {
    parts.push({ element: rail, name: "code-rail", kind: toEnd });
  }
  return parts;
}

interface MovePlan {
  rail: HTMLElement;
  /** The time of the motion, in milliseconds. */
  duration: number;
  headerBottom: number;
  /** The classes of the parts that slide to the end of the screen. */
  toEnd: string;
  /** The classes of the parts that slide to the start of the screen. */
  toStart: string;
  rows: HTMLElement[];
  cards: Card[];
  /** The parts that have names in the old layout. */
  parts: Part[];
  /** The parts that leave, which keep their names only in the old layout. */
  leaving: HTMLElement[];
}

/**
 * Plans the motion from the old layout of the page: the cards that move, and
 * the parts that have names in the old layout. On closing, it fits the rail to
 * the screen. Returns null when the page changes at once, without view
 * transitions or their classes, or with reduced motion.
 */
function planMove({
  main,
  opening,
  anchor,
  navigation,
  toc,
}: MoveTarget): MovePlan | null {
  const rail = main.querySelector<HTMLElement>("[data-code-rail]");
  const duration = rail ? getShellTime(rail) : 0;
  if (!rail || !duration || !document.startViewTransition) return null;
  // The slides take the classes of the pictures. Without classes, the pictures
  // would fade from one layout to the other.
  if (!CSS.supports("view-transition-class", "code-slide")) return null;
  // The sidebar slides to the end of the screen, and the navigation to its
  // start, each by its own width. See code-sidebar.css.
  const rtl = getComputedStyle(rail).direction === "rtl";
  const toEnd = rtl
    ? "code-slide code-slide-left"
    : "code-slide code-slide-right";
  const toStart = rtl
    ? "code-slide code-slide-right"
    : "code-slide code-slide-left";
  const rows = getRows(main);
  const anchorIndex = rows.indexOf(anchor);
  const headerBottom = getHeaderBottom();
  // The cards on the screen, and those near the row that stays, which can come
  // on the screen in the other layout. Each card that moves takes pictures,
  // which the browser takes before the motion starts. On opening, only the rows
  // that fit on the screen around the row that stays can come on it. On
  // closing, tiles are smaller than rows, so more cards can come on it.
  const around = opening
    ? getRowsAround({ anchor, headerBottom })
    : { before: 4, after: 4 };
  const cards = rows.flatMap((row, index): Card | Card[] => {
    const onScreen = isOnScreen(row, headerBottom);
    const near =
      index >= anchorIndex - around.before &&
      index <= anchorIndex + around.after;
    if (!onScreen && !near) return [];
    return { row, onScreen, parts: getCardParts(row, index) };
  });
  const parts = cards.flatMap((card) => card.parts);
  const intro = main.querySelector<HTMLElement>(
    ":scope > .ui-shell-main-intro .ui-pattern-cells",
  );
  if (intro && isOnScreen(intro, headerBottom)) {
    parts.push({ element: intro, name: "code-intro", kind: "code-start" });
  }
  const leaving: Part[] = [];
  if (opening && navigation) {
    leaving.push({ element: navigation, name: "code-nav", kind: toStart });
  }
  if (opening && toc && isOnScreen(toc, headerBottom)) {
    leaving.push({ element: toc, name: "code-toc", kind: "code-under" });
  }
  const stripes = document.querySelector<HTMLElement>("[data-app-toc-stripes]");
  if (opening && toc && stripes && isOnScreen(stripes, headerBottom)) {
    leaving.push({
      element: stripes,
      name: "code-stripes",
      kind: "code-under",
    });
  }
  if (!opening) {
    leaving.push(...getSidebarParts({ main, rail, rows, headerBottom, toEnd }));
  }
  parts.push(...leaving);
  return {
    rail,
    duration,
    headerBottom,
    toEnd,
    toStart,
    rows,
    cards,
    parts,
    leaving: leaving.map(({ element }) => element),
  };
}

/**
 * Moves the page between its layouts with the sidebar closed and open in a view
 * transition. The page takes the new layout at once, and pictures of the parts
 * that move go from the old layout to the new one, without fades: each card
 * between its tile and its row, the intro, the parts of the sidebar from the
 * end of the screen or to it, and the site navigation from the start of the
 * screen or to it. On opening, the sidebar slides over the table of contents.
 * The rest of the page takes the new layout under the pictures, and the header
 * stays above them. Without view transitions, or with reduced motion, the page
 * changes at once.
 */
function move({ update, onFinish, ...target }: MoveParams) {
  const plan = planMove(target);
  if (!plan) {
    update();
    onFinish();
    return;
  }
  const { main, opening, navigation } = target;
  const { rail, duration, headerBottom, toEnd, toStart, rows, cards } = plan;
  // The rail measures the column on the screen in the new layout.
  if (opening) {
    unfitRail(rail);
  }
  // The parts can have their names since a press of the button.
  nameParts(plan.parts);
  const id = ++moveId;
  const root = document.documentElement;
  writeMotion({ time: duration, ease: MOTION_EASE, top: headerBottom });
  // The slides take one of two names of animations on each motion. Safari keeps
  // the animation of a picture from the last transition that had a picture with
  // the same name and animation, which already ended.
  root.setAttribute("data-code-motion", id % 2 ? "a" : "b");
  const transition = document.startViewTransition(() => {
    update();
    const hidden = cards.filter(({ row, onScreen }) => {
      return !onScreen && !isOnScreen(row, headerBottom);
    });
    const coming = opening
      ? getSidebarParts({ main, rail, rows, headerBottom, toEnd })
      : [];
    for (const element of plan.leaving) {
      clearName(element);
    }
    // A card off the screen in both layouts moves where no one sees it, so it
    // keeps only its old picture, which doesn't move.
    for (const { parts } of hidden) {
      for (const { element } of parts) {
        clearName(element);
      }
    }
    // The sidebar comes on opening, and the navigation on closing.
    coming.forEach(setName);
    if (!opening && navigation) {
      setName({ element: navigation, name: "code-nav", kind: toStart });
    }
  });
  // A skipped transition rejects this promise, and the update still runs.
  transition.ready.catch(() => {});
  trackViewTransition(transition);
  void transition.finished.finally(() => {
    if (id === moveId) {
      unfitRail(rail);
      clearMotion();
    }
    onFinish();
  });
}

interface Session {
  main: HTMLElement;
  /** The row whose button opened the sidebar. */
  opener: HTMLElement;
  /** The top of the row that opened the sidebar, before it opened. */
  openerTop: number;
  navigation: HTMLElement | null;
  navigationOpen: boolean;
  toc: HTMLElement | null;
  stop: () => void;
}

let session: Session | null = null;

/**
 * Shows or hides a sidebar of the page shell at once, without its fold, while
 * the code sidebar opens or closes.
 */
function setSnap(panel: HTMLElement | null, snap: boolean) {
  panel?.parentElement?.toggleAttribute("data-code-snap", snap);
}

/**
 * Listens to the page while the sidebar is open. Returns a function that stops,
 * and one that lets the rows get their code once the sidebar shows.
 */
function listen(
  main: HTMLElement,
  opener: HTMLElement,
  navigation: HTMLElement | null,
) {
  const controller = new AbortController();
  const { signal } = controller;
  // Escape closes the sidebar, unless something on the page, such as a popup in
  // an example, handled it. An Ariakit popup stops the event on the document,
  // which doesn't stop the other listeners of the document, so this one is on
  // the window.
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Escape") return;
      if (event.defaultPrevented) return;
      closeCodeSidebar();
    },
    { signal },
  );
  for (const button of document.querySelectorAll("[data-code-sidebar-close]")) {
    // The close button of a row keeps the row in place. The rail has another.
    const row = button.closest("[data-code-cell]")?.parentElement;
    button.addEventListener("click", () => closeCodeSidebar(row), { signal });
  }
  // The site navigation hides while the sidebar is open. Its toggle opens it
  // again, and the code closes for it.
  const navigationObserver = new MutationObserver(() => {
    if (!navigation?.hasAttribute("data-open")) return;
    closeCodeSidebar();
  });
  if (navigation) {
    navigationObserver.observe(navigation, { attributeFilter: ["data-open"] });
  }
  // The rows get their code after the reveal, so it doesn't drop frames: the
  // rows in view first, and then the other rows as they come near the screen.
  // Until then, a row shows the surface of the sidebar. The rows that come near
  // go before the rest of the queue, the rows on the screen first, and a row
  // that goes far waits until it comes back. A jump down the page then doesn't
  // wait for the code of the rows that it passed.
  const nearObserver = new IntersectionObserver(
    (entries) => {
      const onScreen: string[] = [];
      const near: string[] = [];
      const far = new Set<string>();
      for (const entry of entries) {
        const { id } = entry.target;
        if (!entry.isIntersecting) {
          far.add(id);
          continue;
        }
        const { top, bottom } = entry.boundingClientRect;
        const list = bottom > 0 && top < window.innerHeight ? onScreen : near;
        list.push(id);
      }
      unqueuePanels(far);
      queuePanels([...onScreen, ...near], true);
    },
    { rootMargin: "100% 0px" },
  );
  // The theme panel can change the room of the page shell during the motion,
  // before the observer below starts, so this one copies it from the start.
  const wideObserver = new ResizeObserver(() => syncWide(main));
  wideObserver.observe(main);
  // Where the code covers the cards, they leave the focus order once the motion
  // ends, and again after main changes its width. A card shows again to be
  // measured, before the next frame. See code-sidebar.css.
  const cover = () => {
    const focused = document.activeElement;
    // The measure below doesn't depend on the order of the two observers.
    syncWide(main);
    main.removeAttribute("data-code-cover");
    if (isCardCovered(opener)) {
      main.setAttribute("data-code-cover", "");
    }
    keepRowFocus(focused);
  };
  // The code of a row changes the height of main, but not its width.
  let coverWidth = -1;
  const resizeObserver = new ResizeObserver(([entry]) => {
    const width = entry?.contentRect.width;
    if (width == null) return;
    if (width === coverWidth) return;
    coverWidth = width;
    cover();
  });
  const reveal = () => {
    if (signal.aborted) return;
    queuePanels(getIdsInView(main, opener), true);
    setRevealing(false);
    for (const row of getRows(main)) {
      nearObserver.observe(row);
    }
    resizeObserver.observe(main);
  };
  const stop = () => {
    controller.abort();
    navigationObserver.disconnect();
    nearObserver.disconnect();
    wideObserver.disconnect();
    resizeObserver.disconnect();
    clearQueue();
  };
  return { stop, reveal };
}

/** Returns the motion that opens the sidebar from the button of a row. */
function getOpenTarget(row: HTMLElement): MoveTarget | null {
  const main = getMain(row);
  if (!main) return null;
  const navigation = document.getElementById(APP_NAVIGATION_ID);
  const toc = document.getElementById(APP_TOC_ID);
  return {
    main,
    opening: true,
    anchor: row,
    navigation: navigation?.hasAttribute("data-open") ? navigation : null,
    toc: toc?.hasAttribute("data-open") ? toc : null,
  };
}

/**
 * Returns the motion that closes the sidebar. The row stays at its place on the
 * screen. Without one, the row that opened the sidebar stays, while it's in
 * view, or else the first row in view.
 */
function getCloseTarget(
  current: Session,
  row?: HTMLElement | null,
): MoveTarget {
  const { main, opener } = current;
  const openerInView = isOnScreen(opener, getHeaderBottom());
  const anchor = row ?? (openerInView ? opener : getTopRow(main)) ?? opener;
  return {
    main,
    opening: false,
    anchor,
    navigation: current.navigationOpen ? current.navigation : null,
    toc: null,
  };
}

/**
 * Names the parts that move on a press of the button of a row, before its click
 * opens or closes the sidebar, so the page styles them again while the button
 * is down, and not before the first frame of the motion. A press that leaves
 * the button, or ends without a click, takes the names away.
 */
export function pressCodeSidebar(row: HTMLElement, button: HTMLElement) {
  // The parts of a motion keep their names until it ends.
  if (getViewTransitionEnd()) return;
  const target = session ? getCloseTarget(session, row) : getOpenTarget(row);
  if (!target) return;
  const plan = planMove(target);
  if (!plan) return;
  nameParts(plan.parts);
  writeMotion({
    time: plan.duration,
    ease: MOTION_EASE,
    top: plan.headerBottom,
  });
  const id = moveId;
  const controller = new AbortController();
  const release = () => {
    controller.abort();
    // The click comes in the same task as the release of the button, and its
    // motion takes the names.
    setTimeout(() => {
      if (moveId !== id) return;
      clearNames();
      unfitRail(plan.rail);
    });
  };
  const options = { capture: true, signal: controller.signal };
  window.addEventListener("pointerup", release, options);
  window.addEventListener("pointercancel", release, options);
  // A button released over an example in a frame sends its events to the frame,
  // so the press ends once the pointer leaves the button. A click on the button
  // after that names the parts again.
  button.addEventListener("pointerleave", release, options);
}

/**
 * Opens the code sidebar from the button of a row, which stays at its place on
 * the screen.
 */
export function openCodeSidebar(row: HTMLElement) {
  if (session) return;
  const target = getOpenTarget(row);
  if (!target) return;
  const { main } = target;
  const top = row.getBoundingClientRect().top;
  // The measure above styled the page, so this read doesn't. A read in the
  // update of the motion would style the page there once more.
  syncWide(main);
  const navigation = document.getElementById(APP_NAVIGATION_ID);
  const navigationOpen = !!target.navigation;
  const toc = document.getElementById(APP_TOC_ID);
  // The code waits for the motion.
  setRevealing(true);
  const { stop, reveal } = listen(main, row, navigation);
  const current: Session = {
    main,
    opener: row,
    openerTop: top,
    navigation,
    navigationOpen,
    toc,
    stop,
  };
  session = current;
  move({
    ...target,
    update: () => {
      // A motion that starts while the client router has a view transition
      // skips it, so the router can swap the page before this update runs.
      if (!main.isConnected) return;
      // The sidebars of the shell hide at once, and the motion moves the
      // picture of the navigation. The sidebar slides over the picture of the
      // table of contents.
      setSnap(navigation, true);
      setSidebarOpen(navigation, false);
      setSnap(toc, true);
      setSidebarOpen(toc, false);
      main.setAttribute("data-code-open", "");
      flushSync(() => setState({ open: true }));
      // Where the code covers the card, the focus in the card moves to the
      // close button of the code, which shows in the place of the Get code
      // button. The close button moves it back. See preview-card.astro.
      const card = row.querySelector("[data-tile-card]");
      if (card?.contains(document.activeElement) && isCardCovered(row)) {
        const close = row.querySelector<HTMLElement>(
          "[data-code-cell] [data-code-sidebar-close]",
        );
        close?.focus({ preventScroll: true });
      }
      // The first code measures the height that the rows without code take,
      // which can move the row, and the code of the rows above moves it too.
      keepInPlace({
        element: row,
        top,
        busy: () => revealing || queue.length > 0,
        after: getViewTransitionEnd(),
      });
      // The rows on the screen that have their code, since a sign of intent,
      // show it in the new layout, so the sidebar slides in with it. The other
      // rows get theirs after the motion, this row first.
      queuePanels(getIdsInView(main, row), true);
    },
    onFinish: () => {
      // The navigation folds again when the person opens it.
      setSnap(navigation, false);
      if (session !== current) return;
      reveal();
    },
  });
}

/**
 * Closes the code sidebar. The row stays at its place on the screen. Without
 * one, the row whose code has the focus stays, or the row that opened the
 * sidebar, while each is in view, or else the first row in view.
 */
export function closeCodeSidebar(row?: HTMLElement | null) {
  if (!session) return;
  const current = session;
  session = null;
  current.stop();
  // The code hides with the sidebar, so the focus in it moves to the button
  // that opens the code again, in the row whose code has the focus. The page
  // can scroll away from that row, and then the rows in view stay in place.
  const focused = document.activeElement;
  const focusInCode = !!focused?.closest("[data-code-rail], [data-code-cell]");
  const focusedRow = focused?.closest("[data-code-cell]")?.parentElement;
  const focusedRowInView =
    !!focusedRow && isOnScreen(focusedRow, getHeaderBottom());
  const target = getCloseTarget(
    current,
    row ?? (focusedRowInView ? focusedRow : null),
  );
  const { main, anchor } = target;
  const focusRow = focusedRow ?? anchor;
  const { opener } = current;
  const anchorTop = anchor.getBoundingClientRect().top;
  // A tile can have a height in half pixels, and the page scrolls in whole
  // pixels, so the row can be half a pixel off while the sidebar is open. A row
  // that the page didn't move goes back to its exact place.
  const top =
    anchor === opener && Math.abs(anchorTop - current.openerTop) <= 1
      ? current.openerTop
      : anchorTop;
  move({
    ...target,
    update: () => {
      // The client router can swap the page before this update runs.
      if (!main.isConnected) return;
      main.removeAttribute("data-code-open");
      main.removeAttribute("data-code-cover");
      // The sidebars show at once, and the motion moves the picture of the
      // navigation. The sidebar slides away from the table of contents.
      if (current.navigationOpen) {
        setSnap(current.navigation, true);
        setSidebarOpen(current.navigation, true);
      }
      setSidebarOpen(current.toc, true);
      // The code goes with the new layout, which hides the cells. The motion
      // slides out the pictures that the browser took of the cells before this
      // update. Safari would style and lay out the code again in the hidden
      // cells, which takes most of a second once the rows have dozens of files.
      flushSync(() => setState({ open: false, panels: new Set() }));
      if (focusInCode) {
        const toggle =
          focusRow.querySelector<HTMLElement>("[data-code-toggle]");
        toggle?.focus({ preventScroll: true });
      }
      // The scroll keeps the row in place before the new layout shows, so the
      // motion starts from the same place.
      keepInPlace({
        element: anchor,
        top,
        after: getViewTransitionEnd(),
      });
    },
    onFinish: () => {
      setSnap(current.navigation, false);
      setSnap(current.toc, false);
    },
  });
}

/** Opens or closes the code sidebar from the button of a row. */
export function toggleCodeSidebar(row: HTMLElement) {
  if (session) {
    closeCodeSidebar(row);
    return;
  }
  openCodeSidebar(row);
}

// The client router keeps this module for the next page, which starts with the
// sidebar closed. The elements of this page go away with it.
if (typeof document !== "undefined") {
  document.addEventListener("astro:before-swap", () => {
    session?.stop();
    session = null;
    stopKeepInPlace();
    clearQueue();
    clearMotion();
    setState(initialState);
  });
}
