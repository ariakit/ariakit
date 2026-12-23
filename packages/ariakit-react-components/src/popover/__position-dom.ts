/**
 * @license
 * The clipping, viewport, and update rules are adapted from Floating UI.
 * Copyright (c) 2021-present Floating UI contributors
 * Released under the MIT License.
 * https://github.com/floating-ui/floating-ui/blob/master/LICENSE
 */
import { getDocument, getWindow, isNode } from "@ariakit/utils";
import type { Insets, Point, Rect, Size } from "./__position.ts";
import { isFullyClipped } from "./__position.ts";

export interface PositionAnchor {
  /** The element that the anchor rect belongs to, if any. */
  contextElement?: Element;
  getBoundingClientRect: () => Rect;
}

export interface Layout {
  /** The anchor in the coordinate space of the popover. */
  anchor: Rect;
  /** The visible area in the coordinate space of the popover. */
  clip: Rect;
  padding: Insets;
  popover: Size;
  rtl: boolean;
}

let webKit: boolean | undefined;

/** Whether the engine is WebKit, the only one that kept this prefix. */
function isWebKit() {
  // JSDOM doesn't support CSS.supports.
  webKit ??=
    typeof CSS === "object" &&
    "supports" in CSS &&
    CSS.supports("-webkit-backdrop-filter", "none");
  return webKit;
}

function isRoot(element: Element) {
  return element.tagName === "BODY" || element.tagName === "HTML";
}

/** Returns the parent in the rendered tree, across slots and shadow roots. */
function getParent(element: Element): Element | null {
  if (element.assignedSlot) return element.assignedSlot;
  if (element.parentElement) return element.parentElement;
  // Without a parent element, the parent is a shadow root or has no host.
  return (element.parentNode as ShadowRoot | null)?.host ?? null;
}

function isTopLayer(element: Element) {
  try {
    // `:is()` skips the selectors that the browser doesn't support.
    return element.matches(":is(:popover-open, :modal)");
  } catch {
    // A form control named "matches" replaces the method of its form, and some
    // test environments throw for selectors that they don't know.
    return false;
  }
}

/**
 * Whether fixed and absolute elements inside the element are placed in it.
 * https://developer.mozilla.org/en-US/docs/Web/CSS/Containing_block
 */
function isContainingBlock(style: CSSStyleDeclaration) {
  const properties = [
    style.transform,
    style.translate,
    style.scale,
    style.rotate,
    style.perspective,
  ];
  if (!isWebKit()) {
    properties.push(style.filter, style.backdropFilter);
  }
  if (properties.some((value) => value && value !== "none")) return true;
  const { willChange, contain } = style;
  if (/transform|translate|scale|rotate|perspective|filter/.test(willChange)) {
    return true;
  }
  return /paint|layout|strict|content/.test(contain);
}

function clipsContent(style: CSSStyleDeclaration) {
  if (style.display === "inline") return false;
  if (style.display === "contents") return false;
  return /auto|scroll|overlay|hidden|clip/.test(
    style.overflow + style.overflowX + style.overflowY,
  );
}

/** Returns the ancestors that can hide a part of the element. */
export function getClippingAncestors(element: Element) {
  const ancestors: Element[] = [];
  const win = getWindow(element);
  let { position } = win.getComputedStyle(element);
  let current: Element | null = element;
  while (current && !isTopLayer(current)) {
    current = getParent(current);
    if (!current || isRoot(current)) break;
    const style = win.getComputedStyle(current);
    // An absolute element escapes the static ancestors up to its containing
    // block, and a fixed element escapes all of them.
    const escapes =
      position === "fixed" ||
      (position === "absolute" && style.position === "static");
    if (escapes && !isContainingBlock(style)) continue;
    position = style.position;
    if (clipsContent(style)) {
      ancestors.push(current);
    }
  }
  return ancestors;
}

/** Returns how many client pixels one CSS pixel of the element takes. */
function getScale(element: Element, rect: Rect, size: Size): Point {
  const zoom = element.currentCSSZoom ?? 1;
  const getAxisScale = (clientLength: number, length: number) => {
    // Lengths are rounded, so a ratio of small lengths is imprecise. Prefer the
    // exact zoom when it explains the client length.
    if (Math.abs(length * zoom - clientLength) < 1) return zoom;
    const scale = clientLength / length;
    return scale && Number.isFinite(scale) ? scale : zoom;
  };
  return {
    x: getAxisScale(rect.width, size.width),
    y: getAxisScale(rect.height, size.height),
  };
}

/** Returns the size without transforms, with subpixels when possible. */
export function getSize(element: HTMLElement): Size {
  const { offsetWidth, offsetHeight } = element;
  const style = getWindow(element).getComputedStyle(element);
  const width = Number.parseFloat(style.width) || 0;
  const height = Number.parseFloat(style.height) || 0;
  // The computed size leaves out the padding and the borders of a content box.
  const isBorderBox =
    Math.round(width) === offsetWidth && Math.round(height) === offsetHeight;
  if (isBorderBox) return { width, height };
  return { width: offsetWidth, height: offsetHeight };
}

function getViewport(element: Element, fixed: boolean): Rect {
  const win = getWindow(element);
  const html = getDocument(element).documentElement;
  const viewport = win.visualViewport;
  const rect = {
    x: 0,
    y: 0,
    width: viewport?.width ?? html.clientWidth,
    height: viewport?.height ?? html.clientHeight,
  };
  // With an absolute position, WebKit measures client rects from the visual
  // viewport.
  if (viewport && (!isWebKit() || fixed)) {
    rect.x = viewport.offsetLeft;
    rect.y = viewport.offsetTop;
  }
  // The visual viewport includes the space that `scrollbar-gutter` reserves. A
  // larger difference isn't a scrollbar.
  const gutterWidth = html.clientWidth - html.offsetWidth;
  if (gutterWidth > 0 && gutterWidth <= 25) {
    const { scrollbarGutter } = win.getComputedStyle(html);
    // With a gutter on the left edge too, the page starts after it.
    const startsAtEdge = html.getBoundingClientRect().x + win.scrollX <= 0;
    if (startsAtEdge && scrollbarGutter && scrollbarGutter !== "auto") {
      rect.width -= gutterWidth;
    }
  }
  return rect;
}

/** Returns the client rect of the area that the document can scroll to. */
function getDocumentRect(element: Element): Rect {
  const win = getWindow(element);
  const { documentElement: html, body } = getDocument(element);
  const width = Math.max(html.scrollWidth, body.scrollWidth);
  const height = Math.max(html.scrollHeight, body.scrollHeight);
  // Right-to-left content overflows the left edge.
  const rtl = win.getComputedStyle(body).direction === "rtl";
  const x = rtl ? html.clientWidth - width : 0;
  return { x: x - win.scrollX, y: -win.scrollY, width, height };
}

/** Returns the client rect of the area inside the borders and scrollbars. */
function getInnerRect(element: Element): Rect {
  const rect = element.getBoundingClientRect();
  const { offsetWidth, offsetHeight } = element as HTMLElement;
  const scale = getScale(element, rect, {
    width: offsetWidth,
    height: offsetHeight,
  });
  return {
    x: rect.x + element.clientLeft * scale.x,
    y: rect.y + element.clientTop * scale.y,
    width: element.clientWidth * scale.x,
    height: element.clientHeight * scale.y,
  };
}

function intersect(a: Rect, b: Rect): Rect {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  return {
    x,
    y,
    width: Math.min(a.x + a.width, b.x + b.width) - x,
    height: Math.min(a.y + a.height, b.y + b.height) - y,
  };
}

/**
 * Whether the ancestors of the anchor hide all of it. This ignores the browser
 * window, so an anchor that the user can scroll to isn't hidden.
 */
export function isAnchorHidden(anchor: PositionAnchor, popover: Element) {
  const element = anchor.contextElement ?? getDocument(popover).documentElement;
  const clip = getClippingAncestors(element)
    .map(getInnerRect)
    .reduce(intersect, getDocumentRect(element));
  return isFullyClipped(anchor.getBoundingClientRect(), clip);
}

/**
 * Converts a client rect from the document of the element to the document of
 * the popover, for an anchor in a same-origin frame.
 */
function fromFrames(rect: Rect, element: Element, popover: Element) {
  const popoverWindow = getWindow(popover);
  let win = getWindow(element);
  while (win !== popoverWindow && win.frameElement) {
    // Only frame elements embed a window, and they are all HTML elements.
    const frame = win.frameElement as HTMLElement;
    win = getWindow(frame);
    const style = win.getComputedStyle(frame);
    const frameRect = frame.getBoundingClientRect();
    const scale = getScale(frame, frameRect, getSize(frame));
    const left = frame.clientLeft + Number.parseFloat(style.paddingLeft);
    const top = frame.clientTop + Number.parseFloat(style.paddingTop);
    rect = {
      x: frameRect.x + (left + rect.x) * scale.x,
      y: frameRect.y + (top + rect.y) * scale.y,
      width: rect.width * scale.x,
      height: rect.height * scale.y,
    };
  }
  return rect;
}

/** Returns the translation of a computed `matrix()` or `matrix3d()`. */
function getTranslation(transform: string): Point {
  const match = /^matrix(3d)?\((.+)\)$/.exec(transform);
  const values = match?.[2]?.split(",").map(Number);
  const index = match?.[1] ? 12 : 4;
  return { x: values?.[index] ?? 0, y: values?.[index + 1] ?? 0 };
}

export interface ReadLayoutParams {
  anchor: PositionAnchor;
  popover: HTMLElement;
  fixed: boolean;
  /** The space to the edges of the visible area, in client pixels. */
  padding: Insets;
  /** The clipping ancestors of the popover, if the caller knows them. */
  clippingAncestors?: Element[];
}

/**
 * Reads everything that a position needs in one go, so the layout is computed
 * once. The popover measures itself: its client rect minus its translation is
 * where its `top: 0; left: 0` is, whatever the containing block, the scroll
 * position, the zoom, or the scale of its ancestors. While the popover slides,
 * this has an error of up to 0.01 pixels, which can change a rounded position.
 */
export function readLayout({
  anchor,
  popover,
  fixed,
  padding,
  clippingAncestors = getClippingAncestors(popover),
}: ReadLayoutParams): Layout {
  const style = getWindow(popover).getComputedStyle(popover);
  let { transform } = style;
  let popoverRect = popover.getBoundingClientRect();
  // While a transition moves the popover, its clock can advance between two
  // reads in WebKit. Then the rect belongs to another transform, so read again.
  for (let i = 0; i < 5 && transform !== style.transform; i += 1) {
    ({ transform } = style);
    popoverRect = popover.getBoundingClientRect();
  }
  const size = getSize(popover);
  const scale = getScale(popover, popoverRect, size);
  const translation = getTranslation(transform);
  const originX = popoverRect.x - translation.x * scale.x;
  const originY = popoverRect.y - translation.y * scale.y;
  const toLocal = (rect: Rect): Rect => ({
    x: (rect.x - originX) / scale.x,
    y: (rect.y - originY) / scale.y,
    width: rect.width / scale.x,
    height: rect.height / scale.y,
  });
  const clip = clippingAncestors
    .map(getInnerRect)
    .reduce(intersect, getViewport(popover, fixed));
  const anchorRect = fromFrames(
    anchor.getBoundingClientRect(),
    anchor.contextElement ?? popover,
    popover,
  );
  return {
    anchor: toLocal(anchorRect),
    clip: toLocal(clip),
    padding: {
      top: padding.top / scale.y,
      right: padding.right / scale.x,
      bottom: padding.bottom / scale.y,
      left: padding.left / scale.x,
    },
    popover: size,
    rtl: style.direction === "rtl",
  };
}

/** Whether the node contains the element, across frames and shadow roots. */
function isInside(container: Node, element: Element) {
  let current: Element | null = element;
  while (current) {
    if (current === container) return true;
    current = getParent(current) ?? getWindow(current).frameElement;
  }
  return false;
}

/** Returns the documents and the shadow roots that render the elements. */
function getTrees(elements: Element[]) {
  const trees = new Set<Node>();
  for (const element of elements) {
    let current: Element | null = element;
    // The scroller of a slotted element can be in the tree of its slot.
    while (current) {
      trees.add(current.getRootNode());
      current = getParent(current) ?? getWindow(current).frameElement;
    }
  }
  return trees;
}

/**
 * Calls `onMove` when a layout shift moves the element or an ancestor clips it.
 * It observes the exact area of the element, so any move changes the
 * intersection.
 * https://samthor.au/2021/observing-dom/
 */
function watchMove(element: Element, onMove: () => void) {
  const win = getWindow(element);
  const root = getDocument(element);
  let observer: IntersectionObserver | undefined;
  let timeout = 0;

  const disconnect = () => {
    observer?.disconnect();
    observer = undefined;
    win.clearTimeout(timeout);
  };

  const observe = (threshold = 1) => {
    disconnect();
    // JSDOM doesn't support IntersectionObserver.
    if (typeof win.IntersectionObserver !== "function") return;
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const { clientWidth, clientHeight } = root.documentElement;
    const insets = [
      rect.top,
      clientWidth - rect.right,
      clientHeight - rect.bottom,
      rect.left,
    ];
    const hasMoved = () => {
      const nextRect = element.getBoundingClientRect();
      if (nextRect.x !== rect.x) return true;
      if (nextRect.y !== rect.y) return true;
      if (nextRect.width !== rect.width) return true;
      if (nextRect.height !== rect.height) return true;
      return false;
    };
    // Observe first, because `onMove` can stop this watcher.
    const restart = (nextThreshold?: number) => {
      observe(nextThreshold);
      onMove();
    };
    let first = true;
    observer = new win.IntersectionObserver(
      ([entry], currentObserver) => {
        // Firefox and WebKit deliver what an observer queued before it was
        // disconnected.
        if (currentObserver !== observer) return;
        const ratio = entry?.intersectionRatio ?? threshold;
        const isFirst = first;
        first = false;
        if (hasMoved()) return restart();
        if (ratio === threshold) return;
        if (!isFirst) return restart();
        // An ancestor clips a part of the element. That can be new, such as in
        // a panel that closes with an animation, so report it.
        if (ratio) return restart(ratio);
        // It clips all of the element, so wait for any visible part. The next
        // observer can report the same again, so don't start it at once.
        timeout = win.setTimeout(() => restart(1e-7), 1000);
      },
      {
        root,
        threshold,
        rootMargin: insets.map((inset) => `${-Math.floor(inset)}px`).join(" "),
      },
    );
    observer.observe(element);
  };

  // The observed area depends on the size of the window. The caller also
  // listens to this event, so don't report it here.
  const onResize = () => observe();
  win.addEventListener("resize", onResize);
  observe();

  return () => {
    win.removeEventListener("resize", onResize);
    disconnect();
  };
}

export interface WatchLayoutParams {
  anchor: PositionAnchor;
  popover: HTMLElement;
  /** Runs when the layout can have changed. */
  onChange: (reason: "scroll" | "layout") => void;
}

/**
 * Calls `onChange` when something can have moved, resized, or clipped the
 * anchor or resized the popover, and in the first frames, when the page can
 * still change. It doesn't call it at once, so read the layout before.
 *
 * It must send the same updates as `autoUpdate` in Floating UI, because each
 * skipped one leaves the popover in an old place in some page. It differs only
 * in how it listens to scroll events, and in what makes a stop inside
 * `onChange` safe.
 */
export function watchLayout({ anchor, popover, onChange }: WatchLayoutParams) {
  const win = getWindow(popover);
  const anchorElement = anchor.contextElement;
  const elements = anchorElement ? [anchorElement, popover] : [popover];
  const controller = new AbortController();
  const { signal } = controller;

  const onLayout = () => onChange("layout");
  const onScroll = ({ target }: Event) => {
    if (!isNode(target)) return;
    // This listener captures every scroll event. Skip the scrollers that move
    // neither element, such as a list in the popover.
    const moves =
      target.nodeType === Node.DOCUMENT_NODE ||
      elements.some(
        (element) => element !== target && isInside(target, element),
      );
    if (!moves) return;
    onChange("scroll");
  };

  // Scroll events don't cross frames and shadow roots.
  const trees = getTrees(elements);
  for (const tree of trees) {
    tree.addEventListener("scroll", onScroll, {
      capture: true,
      passive: true,
      signal,
    });
  }
  for (const treeWindow of new Set(Array.from(trees, getWindow))) {
    const { visualViewport } = treeWindow;
    treeWindow.addEventListener("resize", onLayout, { signal });
    visualViewport?.addEventListener("resize", onLayout, { signal });
    visualViewport?.addEventListener("scroll", onLayout, { signal });
  }
  const stopWatchingMove = anchorElement && watchMove(anchorElement, onLayout);

  let popoverSize: Size | undefined;
  let frame = 0;
  // JSDOM doesn't support ResizeObserver.
  const resizeObserver =
    typeof win.ResizeObserver === "function"
      ? new win.ResizeObserver((entries) => {
          // The content size leaves out the padding, which can depend on the
          // placement and would make the popover flip without end.
          const size = entries.find(
            ({ target }) => target === popover,
          )?.contentRect;
          const anchorResized = entries.some(
            ({ target }) => target !== popover,
          );
          const popoverResized =
            size?.width !== popoverSize?.width ||
            size?.height !== popoverSize?.height;
          if (!anchorResized && !popoverResized) return;
          // Other changes can follow the ones of the anchor, such as what clips
          // it. Forget the size to report once more in the next frame.
          popoverSize = anchorResized ? undefined : size;
          // The new position can resize the popover again, such as with styles
          // that depend on the placement. Within the same delivery, that
          // reports a "ResizeObserver loop" error, so observe the popover again
          // in the next frame, which also delivers its new size.
          // https://github.com/floating-ui/floating-ui/issues/1740
          resizeObserver?.unobserve(popover);
          win.cancelAnimationFrame(frame);
          frame = win.requestAnimationFrame(() => {
            resizeObserver?.observe(popover);
          });
          onLayout();
        })
      : null;
  for (const element of elements) {
    resizeObserver?.observe(element);
  }

  return () => {
    controller.abort();
    resizeObserver?.disconnect();
    win.cancelAnimationFrame(frame);
    stopWatchingMove?.();
  };
}
