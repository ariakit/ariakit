/**
 * @license
 * The clipping, viewport, and update rules are adapted from Floating UI.
 * Copyright (c) 2021-present Floating UI contributors
 * Released under the MIT License.
 * https://github.com/floating-ui/floating-ui/blob/master/LICENSE
 */
import { getDocument, getWindow, isElement } from "@ariakit/utils";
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
  webKit ??= CSS.supports("-webkit-backdrop-filter", "none");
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
    // A form control named "matches" replaces the method of its form.
    return false;
  }
}

/**
 * Whether fixed and absolute elements inside the element are placed in it.
 * https://developer.mozilla.org/en-US/docs/Web/CSS/Containing_block
 */
function isContainingBlock(element: Element, style: CSSStyleDeclaration) {
  if (style.display === "contents") return false;
  const isInline = style.display === "inline";
  // Only some filters contain elements in an inline element there.
  if (isInline && isWebKit()) return false;
  const { willChange, contain } = style;
  const isSet = (value?: string) => !!value && value !== "none";
  // Filters work on inline elements, but the ones of the root element contain
  // nothing.
  if (element.tagName !== "HTML") {
    if (/filter/.test(willChange)) return true;
    if (!isWebKit() && [style.filter, style.backdropFilter].some(isSet)) {
      return true;
    }
  }
  // The other properties have no effect on inline elements.
  if (isInline) return false;
  if (/transform|translate|scale|rotate|perspective/.test(willChange)) {
    return true;
  }
  if (/paint|layout|strict|content/.test(contain)) return true;
  const { transform, translate, scale, rotate, perspective } = style;
  return [transform, translate, scale, rotate, perspective].some(isSet);
}

function clipsContent(style: CSSStyleDeclaration) {
  if (style.display === "inline") return false;
  if (style.display === "contents") return false;
  return /auto|scroll|overlay|hidden|clip/.test(
    style.overflow + style.overflowX + style.overflowY,
  );
}

/** Returns the ancestors that can hide a part of the element. */
function getClippingAncestors(element: Element) {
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
    if (escapes && !isContainingBlock(current, style)) continue;
    position = style.position;
    if (clipsContent(style)) {
      ancestors.push(current);
    }
  }
  return ancestors;
}

/** Returns how many client pixels one CSS pixel of the element takes. */
function getScale(
  element: Element,
  rect: Rect,
  size: Size,
  // The offset size is rounded.
  tolerance = 1,
): Point {
  const zoom = element.currentCSSZoom ?? 1;
  const getAxisScale = (clientLength: number, length: number) => {
    // A ratio of small lengths is imprecise. Prefer the exact zoom when it
    // explains the client length.
    if (Math.abs(length * zoom - clientLength) < tolerance) return zoom;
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

/** Like `getScale`, but also exact for a small element with a scale near 1. */
function getExactScale(element: Element, rect: Rect): Point {
  const { offsetWidth, offsetHeight } = element as HTMLElement;
  const style = getWindow(element).getComputedStyle(element);
  const getLength = (...properties: string[]) => {
    const lengths = properties.map(
      (property) => Number.parseFloat(style.getPropertyValue(property)) || 0,
    );
    // The first length already has the other ones in a border box.
    if (style.boxSizing === "border-box") return lengths[0] ?? 0;
    return lengths.reduce((sum, length) => sum + length, 0);
  };
  const width = getLength(
    "width",
    "padding-left",
    "padding-right",
    "border-left-width",
    "border-right-width",
  );
  const height = getLength(
    "height",
    "padding-top",
    "padding-bottom",
    "border-top-width",
    "border-bottom-width",
  );
  // Inline elements, scrollbars, and collapsed borders have other lengths.
  const isExact =
    Math.abs(width - offsetWidth) < 0.51 &&
    Math.abs(height - offsetHeight) < 0.51;
  // In a zoomed element, WebKit returns another border width than it draws.
  const isZoomed = (element.currentCSSZoom ?? 1) !== 1;
  const tolerance = isWebKit() && isZoomed ? 1 : 0.05;
  if (isExact) return getScale(element, rect, { width, height }, tolerance);
  return getScale(element, rect, { width: offsetWidth, height: offsetHeight });
}

function getViewport(element: Element): Rect {
  const win = getWindow(element);
  const html = getDocument(element).documentElement;
  const viewport = win.visualViewport;
  const rect = {
    x: 0,
    y: 0,
    width: viewport?.width ?? html.clientWidth,
    height: viewport?.height ?? html.clientHeight,
  };
  // WebKit measures client rects from the visual viewport.
  if (viewport && !isWebKit()) {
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
    const scale = getExactScale(frame, frameRect);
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

/** Returns the client position of the start of the page. */
function getPageOrigin(element: Element, fixed: boolean): Point {
  const win = getWindow(element);
  const html = getDocument(element).documentElement;
  const rect = html.getBoundingClientRect();
  const style = win.getComputedStyle(html);
  // The page starts before the margin of its root element.
  const x = rect.x - (Number.parseFloat(style.marginLeft) || 0);
  const y = rect.y - (Number.parseFloat(style.marginTop) || 0);
  if (!fixed) return { x, y };
  // WebKit measures client rects from the visual viewport, which moves on the
  // page of a fixed element.
  const viewport = isWebKit() ? win.visualViewport : null;
  // Without the scroll, only a scrollbar on the left is before the page.
  return {
    x: x + win.scrollX - (viewport?.offsetLeft ?? 0),
    y: -(viewport?.offsetTop ?? 0),
  };
}

/**
 * Returns the element that contains the popover, which is where its position
 * starts. Without one, it starts with the page.
 */
function getContainer(popover: HTMLElement, fixed: boolean) {
  const win = getWindow(popover);
  const { offsetParent } = popover;
  let current: Element | null = popover;
  while (current && !isTopLayer(current)) {
    current = getParent(current);
    if (!current) return null;
    const style = win.getComputedStyle(current);
    if (isContainingBlock(current, style)) return current;
    const isPositioned =
      style.position !== "static" && style.display !== "contents";
    if (isPositioned && !fixed) return current;
    // The browser knows more reasons to contain the popover, but it also
    // returns table elements, the body, and the first element with another
    // zoom.
    if (current !== offsetParent) continue;
    if (!fixed && /^(BODY|TABLE|TD|TH)$/.test(current.tagName)) continue;
    if (current.currentCSSZoom !== popover.currentCSSZoom) continue;
    return current;
  }
  return null;
}

function isInline(style: CSSStyleDeclaration) {
  return /^(inline|contents|ruby)$/.test(style.display);
}

/** Returns the element whose size gives the scale of the container. */
function getScaleElement(container: Element) {
  if (!isWebKit()) return container;
  const win = getWindow(container);
  // WebKit rounds the offset size of an inline element outward, up to 2px more
  // than its real size, which is a lot for a line of text. Transforms have no
  // effect on inline elements, so they have the scale of their closest block,
  // apart from their own zoom.
  let current: Element | null = container;
  while (current && isInline(win.getComputedStyle(current))) {
    current = getParent(current);
  }
  if (!current) return container;
  const { offsetWidth, offsetHeight } = current as HTMLElement;
  // An empty block can't tell the scale, and SVG elements, such as
  // `foreignObject`, have no offset size.
  if (!offsetWidth && !offsetHeight) return container;
  return current;
}

/**
 * Like `getExactScale`, but also for an element with an axis that can't be
 * measured in WebKit. That axis takes the scale of the other one, because most
 * transforms scale both the same.
 */
function getUniformScale(element: Element): Point {
  const rect = element.getBoundingClientRect();
  if (!isWebKit()) return getExactScale(element, rect);
  const { offsetWidth, offsetHeight } = element as HTMLElement;
  if (isInline(getWindow(element).getComputedStyle(element))) {
    // The rounded size matters less on the longer axis.
    const { x, y } = getExactScale(element, rect);
    return offsetWidth > offsetHeight ? { x, y: x } : { x: y, y };
  }
  const [firstRect = rect, secondRect] = element.getClientRects();
  const { x, y } = getExactScale(element, firstRect);
  if (secondRect) {
    // The offset size of a block that continues in another column is the one of
    // a single long column. Its first part is shorter, so the axis that splits
    // measures a smaller scale.
    const max = Math.max(x, y);
    return { x: max, y: max };
  }
  if (!offsetHeight) return { x, y: x };
  if (!offsetWidth) return { x: y, y };
  return { x, y };
}

/** Returns where the position of the popover starts, and its scale. */
function getOrigin(popover: HTMLElement, fixed: boolean) {
  const zoom = popover.currentCSSZoom ?? 1;
  const container = getContainer(popover, fixed);
  if (!container) {
    return { ...getPageOrigin(popover, fixed), scale: { x: zoom, y: zoom } };
  }
  const rect = container.getBoundingClientRect();
  const scaleElement = getScaleElement(container);
  const scale = getUniformScale(scaleElement);
  const isPage = container === getDocument(container).scrollingElement;
  const scrollLeft = isPage ? 0 : container.scrollLeft;
  const scrollTop = isPage ? 0 : container.scrollTop;
  const ownZoom = zoom / (scaleElement.currentCSSZoom ?? 1);
  return {
    x: rect.x + (container.clientLeft - scrollLeft) * scale.x,
    y: rect.y + (container.clientTop - scrollTop) * scale.y,
    scale: { x: scale.x * ownZoom, y: scale.y * ownZoom },
  };
}

export interface ReadLayoutParams {
  anchor: PositionAnchor;
  popover: HTMLElement;
  /** The space to the edges of the visible area, in client pixels. */
  padding: Insets;
}

/**
 * Reads everything that a position needs in one go, so the layout is computed
 * once. It never reads where the popover is now, because styles and animations
 * of the popover itself can move it.
 */
export function readLayout({
  anchor,
  popover,
  padding,
}: ReadLayoutParams): Layout {
  const style = getWindow(popover).getComputedStyle(popover);
  const fixed = style.position === "fixed";
  const size = getSize(popover);
  const origin = getOrigin(popover, fixed);
  const { scale } = origin;
  const toLocal = (rect: Rect): Rect => ({
    x: (rect.x - origin.x) / scale.x,
    y: (rect.y - origin.y) / scale.y,
    width: rect.width / scale.x,
    height: rect.height / scale.y,
  });
  const clip = getClippingAncestors(popover)
    .map(getInnerRect)
    .reduce(intersect, getViewport(popover));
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
  onChange: () => void;
}

/**
 * Calls `onChange` when something can have moved, resized, or clipped the
 * anchor or resized the popover, and in the first frames, when the page can
 * still change. It doesn't call it at once, so the caller must also read the
 * first layout.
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

  const onScroll = ({ target }: Event) => {
    // The window listener below reports the scroll events of the page.
    if (!isElement(target)) return;
    // This listener captures every scroll event. Skip the scrollers that move
    // neither element, such as a list in the popover.
    const moves = elements.some(
      (element) => element !== target && isInside(target, element),
    );
    if (!moves) return;
    // The page can also change the layout in its scroll listeners. A listener
    // that is added now runs after them, in the same event.
    target.addEventListener("scroll", onChange, { once: true, signal });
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
    treeWindow.addEventListener("scroll", onChange, {
      passive: true,
      signal,
    });
    treeWindow.addEventListener("resize", onChange, { signal });
    visualViewport?.addEventListener("resize", onChange, { signal });
    visualViewport?.addEventListener("scroll", onChange, { signal });
  }
  const stopWatchingMove = anchorElement && watchMove(anchorElement, onChange);

  let popoverSize: Size | undefined;
  let frame = 0;
  const resizeObserver = new win.ResizeObserver((entries) => {
    // The content size leaves out the padding, which can depend on the
    // placement and would make the popover flip without end.
    const size = entries.find(({ target }) => target === popover)?.contentRect;
    const anchorResized = entries.some(({ target }) => target !== popover);
    const popoverResized =
      size?.width !== popoverSize?.width ||
      size?.height !== popoverSize?.height;
    if (!anchorResized && !popoverResized) return;
    // Other changes can follow the ones of the anchor, such as what clips it.
    // Forget the size to report once more in the next frame.
    popoverSize = anchorResized ? undefined : size;
    // The new position can resize the popover again, such as with styles that
    // depend on the placement. Within the same delivery, that reports a
    // "ResizeObserver loop" error, so observe the popover again in the next
    // frame, which also delivers its new size.
    // https://github.com/floating-ui/floating-ui/issues/1740
    resizeObserver.unobserve(popover);
    win.cancelAnimationFrame(frame);
    frame = win.requestAnimationFrame(() => {
      resizeObserver.observe(popover);
    });
    onChange();
  });
  for (const element of elements) {
    resizeObserver.observe(element);
  }

  return () => {
    controller.abort();
    resizeObserver.disconnect();
    win.cancelAnimationFrame(frame);
    stopWatchingMove?.();
  };
}
