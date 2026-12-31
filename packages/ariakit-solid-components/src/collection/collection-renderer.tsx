import { useStoreState } from "@ariakit/solid-store";
import { createInstance, createMergedRef } from "@ariakit/solid-utils";
import type { Options, Props, WrapInstance } from "@ariakit/solid-utils";
import {
  getScrollingElement,
  getWindow,
  invariant,
  isElement,
  isFalsyBooleanCallback,
  shallowEqual,
} from "@ariakit/utils";
import type { AnyObject, BooleanOrCallback, EmptyObject } from "@ariakit/utils";
import { isServer } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import {
  createContext,
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  For,
  merge,
  omit,
  onCleanup,
  Show,
  untrack,
  useContext,
} from "solid-js";
import { subscribeScrollIntoView } from "./__scroll-into-view.ts";
import { useCollectionContext } from "./collection-context.tsx";
import type {
  CollectionStore,
  CollectionStoreItem,
} from "./collection-store.ts";

const TagName = "div";
type TagName = typeof TagName;

type ItemStyle = Omit<JSX.CSSProperties, "height" | "width"> & {
  height?: number | string;
  width?: number | string;
};

type NestedRendererItemProps = Pick<
  CollectionRendererOptions,
  | "gap"
  | "orientation"
  | "itemSize"
  | "estimatedItemSize"
  | "padding"
  | "paddingStart"
  | "paddingEnd"
>;

interface ItemObject extends AnyObject, NestedRendererItemProps {
  /**
   * The item unique identifier. If not specified, an ID will be assigned based
   * on the item's index. If it's a nested item and the item is not included in
   * the `items` property of its parent, it must be composed by all the
   * ancestors' IDs and the item's ID, separated by slashes (e.g.,
   * `grand/parent/item`).
   */
  id?: string;
  /**
   * The item style object. If the `width` or `height` properties are specified,
   * they will be used to calculate the item size.
   */
  style?: ItemStyle;
  /**
   * A list of nested items. Passing this property will help measure the item
   * size.
   */
  items?: readonly Item[];
  /**
   * The rendered item element. This property is assigned to the `items` state
   * on the collection store and can be used to calculate the item size.
   */
  element?: HTMLElement | null;
}

type Item = ItemObject | string | number | boolean | null | undefined;

type Items<T extends Item> = number | readonly T[];

interface BaseItemProps {
  id: string;
  ref: JSX.RefCallback<HTMLElement>;
  style: JSX.CSSProperties;
  index: number;
}

type ItemProps<
  T extends Item,
  P extends BaseItemProps = BaseItemProps,
> = unknown extends T
  ? P
  : P & (T extends AnyObject ? Omit<T, keyof P> : { value: T });

type RawItemProps<T extends Item> = unknown extends T
  ? EmptyObject
  : T extends AnyObject
    ? T
    : { value: T };

interface Data {
  indices: Map<string, number>;
  sizes: Map<string, number>;
  averageSize: number;
  estimatedItemSize: number;
  gap: number;
  paddingStart: number;
  start: Float64Array;
  end: Float64Array;
}

interface CollectionRendererContextValue {
  store: CollectionRendererOptions["store"];
  orientation: "horizontal" | "vertical";
  overscan: number;
  scroller: Element | null | undefined;
  childrenData: Map<string, Data>;
}

const CollectionRendererContext =
  createContext<CollectionRendererContextValue | null>(null);

function createTask() {
  let raf = 0;

  const run = (cb: () => void) => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      cb();
    });
  };

  const cancel = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };

  return { run, cancel };
}

function findNearestIndex<T extends Item = any>(
  items: Items<T>,
  target: number,
  getValue: (index: number) => number,
) {
  let left = 0;
  let right = getItemsLength(items) - 1;
  while (left <= right) {
    const index = ((left + right) / 2) | 0;
    const value = getValue(index);
    if (value === target) {
      return index;
    } else if (value < target) {
      left = index + 1;
    } else {
      right = index - 1;
    }
  }
  if (left > 0) {
    return left - 1;
  }

  return 0;
}

function getItemsLength<T extends Item>(items: Items<T>) {
  return typeof items === "number" ? items : items.length;
}

function getItemObject(item: Item): ItemObject {
  if (!item || typeof item !== "object") {
    return { value: item };
  }
  return item;
}

function getItemId(item: Item, index: number, baseId?: string) {
  invariant(baseId, "CollectionRenderer must be given an `id` prop.");
  if (item && typeof item === "object") {
    const itemObject = getItemObject(item);
    if (itemObject.id != null) {
      return itemObject.id;
    }
  }

  return `${baseId}/${index}`;
}

function getItem<T extends Item = any>(
  items: Items<T>,
  index: number,
): RawItemProps<T> | null {
  if (typeof items === "number") {
    if (index >= items) return null;
    return {} as RawItemProps<T>;
  }

  const item = items[index];
  if (!item) return null;

  if (typeof item === "object") {
    return item as RawItemProps<T>;
  }
  return { value: item } as unknown as RawItemProps<T>;
}

// Observe the same box that getElementSize measures. The default content box
// misses changes of the padding and the border.
const elementObserverOptions: ResizeObserverOptions = { box: "border-box" };

/**
 * Returns the border-box layout size without CSS transforms or integer
 * rounding.
 */
function getElementSize(element: HTMLElement, horizontal: boolean) {
  if (!element.getClientRects().length) return 0;
  const style = getWindow(element).getComputedStyle(element);
  const size = Number.parseFloat(horizontal ? style.width : style.height);
  if (!Number.isFinite(size)) {
    return horizontal ? element.offsetWidth : element.offsetHeight;
  }
  if (style.boxSizing === "border-box") {
    return size;
  }

  const start = horizontal ? "Left" : "Top";
  const end = horizontal ? "Right" : "Bottom";

  return (
    size +
    Number.parseFloat(style[`padding${start}`]) +
    Number.parseFloat(style[`padding${end}`]) +
    Number.parseFloat(style[`border${start}Width`]) +
    Number.parseFloat(style[`border${end}Width`])
  );
}

function getItemSize(
  item: Item,
  horizontal: boolean,
  fallbackElement?: HTMLElement | null | false,
): number {
  const itemObject = getItemObject(item);
  const prop = horizontal ? "width" : "height";
  const style = itemObject.style;
  if (style) {
    const size = style[prop];
    if (typeof size === "number") {
      return size;
    }
    if (typeof size === "string" && size.endsWith("px")) {
      const pixels = Number(size.slice(0, -2));
      if (Number.isFinite(pixels)) {
        return pixels;
      }
    }
  }

  const items = itemObject.items;
  const hasSameOrientation =
    !itemObject.orientation ||
    (horizontal && itemObject.orientation === "horizontal") ||
    (!horizontal && itemObject.orientation === "vertical");

  // When the nested items run along the axis being measured, the item's size is
  // the sum of its children's sizes. When they run along the cross axis (e.g. a
  // horizontal group inside a vertical list), summing would measure the wrong
  // axis, so we fall through to the element/max-child measurement below
  // instead.
  if (items?.length && hasSameOrientation) {
    const paddingStart = itemObject.paddingStart ?? itemObject.padding ?? 0;
    const paddingEnd = itemObject.paddingEnd ?? itemObject.padding ?? 0;
    const padding = paddingStart + paddingEnd;
    const initialSize = (itemObject.gap ?? 0) * (items.length - 1) + padding;
    if (itemObject.itemSize) {
      return initialSize + itemObject.itemSize * items.length;
    }

    const totalSize = items.reduce<number>(
      (sum, item) => sum + getItemSize(item, horizontal),
      initialSize,
    );
    if (totalSize !== initialSize) {
      return totalSize;
    }
  }

  const element =
    fallbackElement !== false ? itemObject.element || fallbackElement : null;
  if (element?.isConnected) {
    return getElementSize(element, horizontal);
  }

  // The nested items run along the cross axis, so the item's extent along the
  // measured axis is the largest child extent rather than the sum.
  if (items?.length && !hasSameOrientation) {
    const maxSize = items.reduce<number>(
      (max, item) => Math.max(max, getItemSize(item, horizontal)),
      0,
    );
    if (maxSize) {
      return maxSize;
    }
  }

  return 0;
}

function getScrollOffset(scroller: Element | Window, horizontal: boolean) {
  if ("scrollX" in scroller) {
    return horizontal ? scroller.scrollX : scroller.scrollY;
  }
  return horizontal ? scroller.scrollLeft : scroller.scrollTop;
}

function getViewport(scroller: Element) {
  const { defaultView, documentElement } = scroller.ownerDocument;
  if (scroller === documentElement) {
    return defaultView;
  }
  return scroller;
}

function getScrollElement(
  renderer: HTMLElement,
  scrollElement: CollectionRendererOptions["scrollElement"],
): Element | null {
  if (scrollElement === undefined) {
    return getScrollingElement(renderer);
  }
  if (typeof scrollElement === "function") {
    return scrollElement(renderer);
  }

  const element = scrollElement as HTMLElement | null | undefined;
  if (isElement(element)) {
    return element;
  }
  if (scrollElement && "current" in scrollElement) {
    return scrollElement.current;
  }

  return scrollElement;
}

/**
 * Returns the offset of the element from the start of the scroller's scrollable
 * content.
 */
function getElementOffset(
  element: HTMLElement,
  scroller: Element,
  horizontal: boolean,
): number {
  const win = getWindow(element);
  const htmlElement = win?.document.documentElement;
  const elementRect = element.getBoundingClientRect();
  const elementOffset = horizontal ? elementRect.left : elementRect.top;
  if (scroller === htmlElement) {
    const scrollOffset = getScrollOffset(win, horizontal);
    return scrollOffset + elementOffset;
  }

  const scrollOffset = getScrollOffset(scroller, horizontal);
  const view = getScrollerView(scroller, horizontal);
  return (elementOffset - view.start) / view.scale + scrollOffset;
}

interface Offsets {
  /** Where the view of the scroller starts in the renderer. */
  start: number;
  /** Where the view of the scroller ends in the renderer. */
  end: number;
  /** Where the renderer starts in the content of the scroller. */
  position: number;
}

function getOffsets(
  renderer: HTMLElement,
  scroller: Element,
  horizontal: boolean,
): Offsets {
  const scrollOffset = getScrollOffset(scroller, horizontal);
  const position = getElementOffset(renderer, scroller, horizontal);
  const scrollSize = horizontal ? scroller.clientWidth : scroller.clientHeight;
  const start = scrollOffset - position;
  const end = start + scrollSize;

  return { start, end, position };
}

interface ObserveShiftedViewParams {
  renderer: HTMLElement;
  scroller: Element;
  horizontal: boolean;
  /** Moves the view to the start (-1) or the end (1) of the content. */
  direction: -1 | 1;
  /** How far the view moves. */
  distance: number;
  onEnter: () => void;
}

/**
 * Checks if the renderer moved in the content of the scroller. A scroll or a
 * resize alone doesn't move it.
 */
function hasMoved(offsets: Offsets, prevOffsets: Offsets, scroller: Element) {
  const distance = Math.abs(offsets.position - prevOffsets.position);
  return distance > getScrollTolerance(scroller);
}

/**
 * Calls `onEnter` when the renderer comes into the view of the scroller, with
 * that view moved by a distance. This tells when a place in the renderer comes
 * into the real view, even when that place has no element: when the distance is
 * the one from that place to an edge of the renderer, the moved view gets to
 * that edge at the same time as the real view gets to that place.
 */
function observeShiftedView({
  renderer,
  scroller,
  horizontal,
  direction,
  distance,
  onEnter,
}: ObserveShiftedViewParams) {
  // There is only one call until the renderer leaves the moved view again. Be a
  // little late, because an earlier call could be for a place that only touches
  // the view, or for a move that hasMoved ignores. Chrome rounds margins down
  // to whole pixels.
  const delay = getScrollTolerance(scroller) + layoutRoundingTolerance;
  const margin = direction * Math.ceil(distance + delay);
  const { IntersectionObserver } = getWindow(renderer);
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      onEnter();
    },
    {
      // In an iframe, the default root is the view of the top page.
      root:
        getViewport(scroller) === scroller ? scroller : scroller.ownerDocument,
      rootMargin: horizontal
        ? `0px ${margin}px 0px ${-margin}px`
        : `${-margin}px 0px ${margin}px`,
    },
  );
  observer.observe(renderer);

  return () => observer.disconnect();
}

interface AnchorPosition {
  start: number;
  end: number;
}

// How many times a renderer gave the item around each anchor element its first
// layout. Nested renderers have the same anchor element, and each one records
// its own position, because they can have different scroll elements and
// orientations. A record is valid only while this number does not change.
const anchorFirstLayouts = new WeakMap<HTMLElement, number>();

function hasOffsetSize(element: Element): element is HTMLElement {
  return "offsetHeight" in element;
}

/**
 * Returns where the view of the scroller starts, in the units of
 * `getBoundingClientRect()`, and the scale of those units. A CSS transform on
 * the scroller or on an ancestor scales its rectangle, as the scale transition
 * of a popup does. Scroll positions and layout sizes are not scaled.
 */
function getScrollerView(scroller: Element, horizontal: boolean) {
  // The view of the document is the viewport.
  if (getViewport(scroller) !== scroller) {
    return { start: 0, scale: 1 };
  }

  const rect = scroller.getBoundingClientRect();
  const rectSize = horizontal ? rect.width : rect.height;
  let layoutSize = 0;
  if (hasOffsetSize(scroller)) {
    layoutSize = getElementSize(scroller, horizontal);
  }

  // offsetHeight and offsetWidth round fractional layout sizes, which makes
  // their ratio drift from the scale of a transformed scroll element.
  const scale = layoutSize ? rectSize / layoutSize || 1 : 1;
  // The view of an element starts inside its border.
  const border = horizontal ? scroller.clientLeft : scroller.clientTop;
  const rectStart = horizontal ? rect.left : rect.top;
  return { start: rectStart + border * scale, scale };
}

/**
 * Returns the position of the anchor in the content of the scroller, in the
 * units of the scroll position.
 */
function getAnchorPosition(
  anchor: HTMLElement,
  scroller: Element,
  horizontal: boolean,
): AnchorPosition {
  const rect = anchor.getBoundingClientRect();
  const rectStart = horizontal ? rect.left : rect.top;
  const rectSize = horizontal ? rect.width : rect.height;
  const view = getScrollerView(scroller, horizontal);
  const viewport = getViewport(scroller) ?? scroller;
  const scrollOffset = getScrollOffset(viewport, horizontal);
  const start = scrollOffset + (rectStart - view.start) / view.scale;

  return { start, end: start + rectSize / view.scale };
}

function getScrollTolerance(scroller: Element) {
  const pixelRatio = getWindow(scroller).devicePixelRatio || 1;
  // At reduced zoom, scroll positions round to device pixels larger than one
  // CSS pixel. Keep that rounding from being treated as an item leaving view.
  // Scale conversions also add floating-point error at the tolerance boundary.
  return Math.max(1, 1 / pixelRatio) + 0.01;
}

/**
 * Returns the distance to scroll the scroller so that the anchor is at the
 * nearest edge of its view. Returns 0 when the anchor is in view.
 */
function getRevealDistance(
  anchor: HTMLElement,
  scroller: Element,
  horizontal: boolean,
) {
  const rect = anchor.getBoundingClientRect();
  const start = horizontal ? rect.left : rect.top;
  const end = horizontal ? rect.right : rect.bottom;
  const clientSize = horizontal ? scroller.clientWidth : scroller.clientHeight;
  const view = getScrollerView(scroller, horizontal);
  const viewEnd = view.start + clientSize * view.scale;

  // Compare the edges and their tolerance in scroll-position units, including
  // when a CSS transform scales the rectangles.
  const startDistance = (start - view.start) / view.scale;
  const endDistance = (end - viewEnd) / view.scale;
  const tolerance = getScrollTolerance(scroller);
  if (startDistance >= -tolerance && endDistance <= tolerance) return 0;

  // An anchor that is larger than the view stops where it fills the view.
  if (startDistance < 0 && endDistance < 0) {
    return Math.max(startDistance, endDistance);
  }
  if (startDistance > 0 && endDistance > 0) {
    return Math.min(startDistance, endDistance);
  }

  return 0;
}

interface PendingAnchor {
  data: Data;
  element: HTMLElement;
  scroller: Element;
  scrollOffset: number;
  position: AnchorPosition;
  firstLayouts: number;
}

function getItemsEnd<T extends Item>(props: {
  baseId?: string;
  items: Items<T>;
  data: Data;
  gap: number;
  horizontal: boolean;
  itemSize?: number;
  estimatedItemSize: number;
  paddingStart: number;
  paddingEnd: number;
}) {
  const length = getItemsLength(props.items);
  const totalPadding = props.paddingStart + props.paddingEnd;
  if (!length) {
    return totalPadding;
  }

  const lastIndex = length - 1;
  const totalGap = lastIndex * props.gap;
  if (props.itemSize != null) {
    return length * props.itemSize + totalGap + totalPadding;
  }

  const defaultEnd = length * props.estimatedItemSize + totalGap + totalPadding;
  if (!props.baseId) {
    return defaultEnd;
  }

  const lastItem = getItem(props.items, lastIndex);
  const lastItemId = getItemId(lastItem, lastIndex, props.baseId);
  const index = props.data.indices.get(lastItemId);
  const lastEnd = index != null && props.data.end[index];
  if (lastEnd) {
    return lastEnd + props.paddingEnd;
  }
  if (!Array.isArray(props.items)) {
    return defaultEnd;
  }

  const end = props.items.reduce<number>(
    (sum, item) => sum + getItemSize(item, props.horizontal, false),
    0,
  );
  if (!end) {
    return defaultEnd;
  }

  return end + totalGap + totalPadding;
}

// Browsers round the padding, the position, and the available space of an item
// to layout units, such as 1/64 of a pixel. These errors add up to less than
// three units, which is 3/16 of a CSS pixel when the browser zoom is 25%.
const layoutRoundingTolerance = 0.25;

function getData<T extends Item>(props: {
  indices: Map<string, number>;
  items: Items<T>;
  data: Data;
  gap: number;
  horizontal: boolean;
  sizedItems: Set<string>;
  elements: Map<string, HTMLElement>;
  paddingStart: number;
  estimatedItemSize: number;
}) {
  const { indices, data, gap, paddingStart } = props;
  const length = getItemsLength(props.items);
  let sizes = data.sizes;

  // Only mounted rows and items with their own size information can change the
  // layout. Reading the size of an element is expensive, so read it once.
  const measure = (itemId: string) => {
    const index = indices.get(itemId);
    if (index == null) return;

    const item = getItem(props.items, index);
    const previous = data.sizes.get(itemId);
    let size = getItemSize(item, props.horizontal, props.elements.get(itemId));
    if (size && props.horizontal && index === length - 1) {
      // The last horizontal item can only take the space its previous size gave
      // it. Ignore rounding errors so it doesn't grow on each pass.
      // https://github.com/ariakit/ariakit/issues/9045
      const prevSize =
        previous ?? (data.indices.has(itemId) ? data.averageSize : undefined);
      if (
        prevSize != null &&
        Math.abs(size - prevSize) < layoutRoundingTolerance
      ) {
        size = prevSize;
      }
    }

    // Keep measured sizes by id across reorders and filtering. Reconstructing
    // them from the offsets introduces rounding errors on subsequent passes.
    // https://github.com/ariakit/ariakit/issues/7792
    if (size && size !== previous) {
      if (sizes === data.sizes) {
        sizes = new Map(sizes);
      }
      sizes.set(itemId, size);
    }
  };

  for (const id of props.sizedItems) {
    measure(id);
  }
  for (const id of props.elements.keys()) {
    if (!props.sizedItems.has(id)) {
      measure(id);
    }
  }

  if (
    indices === data.indices &&
    sizes === data.sizes &&
    gap === data.gap &&
    paddingStart === data.paddingStart &&
    data.estimatedItemSize === props.estimatedItemSize
  )
    return;

  // Changing the average moves every estimated row. Store offsets in list order
  // so updating them doesn't require cloning a map of all the items.
  const start = new Float64Array(length);
  const end = new Float64Array(length);
  for (const [id, size] of sizes) {
    const index = indices.get(id);
    if (index != null) {
      end[index] = size;
    }
  }

  // Compute the average in list order, independent of the order in which items
  // were measured. Use the end array for sizes until offsets are known.
  let sizesCount = 0;
  let averageSize = props.estimatedItemSize;
  for (const size of end) {
    if (!size) continue;
    averageSize = (averageSize * sizesCount + size) / (sizesCount + 1);
    sizesCount += 1;
  }

  let offset = paddingStart;
  for (let index = 0; index < length; index += 1) {
    start[index] = offset;
    offset += end[index] || averageSize;
    end[index] = offset;
    offset += gap;
  }

  return {
    indices,
    sizes,
    averageSize,
    estimatedItemSize: props.estimatedItemSize,
    start,
    end,
    gap,
    paddingStart,
  };
}

/** Returns live props for a virtualized collection. */
export function useCollectionRenderer<T extends Item = any>(
  props: CollectionRendererProps<T>,
): Props<TagName> {
  const context = useCollectionContext();
  const store = () => props.store ?? context;
  const items = useStoreState(store, ["items"], (state) => {
    const items = props.items ?? (state?.items as T[] | undefined);
    invariant(
      items != null,
      process.env.NODE_ENV !== "production" &&
        "CollectionRenderer must be either wrapped in a Collection component or be given an `items` prop.",
    );

    return items;
  });

  const contextParent = useContext(CollectionRendererContext);
  const parent = () =>
    store() && contextParent?.store !== store() ? null : contextParent;
  const orientation = () =>
    props.orientation ?? parent()?.orientation ?? "vertical";
  const horizontal = () => orientation() === "horizontal";
  const overscan = () => props.overscan ?? parent()?.overscan ?? 1;
  const gap = () => props.gap ?? 0;
  const paddingStart = () => props.paddingStart ?? props.padding ?? 0;
  const paddingEnd = () => props.paddingEnd ?? props.padding ?? 0;
  const estimatedItemSize = () => props.estimatedItemSize ?? 40;
  const defaultId = createUniqueId();
  const baseId = () => props.id || defaultId;
  const [element, setElement] = createSignal<HTMLDivElement | undefined>(
    undefined,
    { ownedWrite: true },
  );
  const ref = createMergedRef(props, setElement);

  // A Solid ref can run before insertion. A popup can also mount an empty
  // renderer while hidden. Resolve its scroller after the items reach the DOM,
  // before the popup presents the selected item.
  const [renderer, setRenderer] = createSignal<HTMLDivElement>();

  createEffect(
    () => (getItemsLength(items()) ? element() : undefined),
    (node) => {
      // Use the sizes of persistent groups before filling the first viewport. A
      // single nested list can be much taller than the estimate for a row.
      if (node && elements.size && untrack(() => itemIndices().hasGroups)) {
        const next = untrack(() => computeData(data()));
        if (next) {
          setData(next);
        }
      }

      setRenderer(node);
    },
  );

  // Only explicit scrollers are inherited. An automatic scroller can be
  // different for each nested list. A resolver can itself read signals.
  const explicitScroller = createMemo(() => {
    const target = props.scrollElement;
    if (target === undefined) {
      return parent()?.scroller;
    }

    const node = renderer();
    return node ? getScrollElement(node, target) : null;
  });

  const [scroller, setScroller] = createSignal(() => {
    const target = explicitScroller();
    if (target !== undefined) {
      return target;
    }

    const node = renderer();
    return node ? getScrollingElement(node) : null;
  });

  // A nearer ancestor can gain or lose overflow as the list or its available
  // space changes. Switching scrollers can resize the observed boxes again, so
  // wait for a new frame.
  createEffect(
    () => ({
      node: renderer(),
      target: explicitScroller() === undefined && scroller(),
    }),
    ({ node, target }) => {
      if (!node) return;
      if (!target) return;

      const task = createTask();
      const observer = new ResizeObserver(() => {
        task.run(() => setScroller(getScrollingElement(node)));
      });
      for (let box: Element | null = node; box; box = box.parentElement) {
        observer.observe(box);
        if (box === target) break;
      }

      return () => {
        task.cancel();
        observer.disconnect();
      };
    },
  );

  const view = createMemo(() => {
    const node = renderer();
    const target = scroller();
    if (!node) return;
    if (!target) return;

    const axis = horizontal();
    // A nested list can change overscan and inherit a new scroller in the same
    // update. Never render that range with the old scroller's offsets.
    const read = () => getOffsets(node, target, axis);
    const [offsets, setOffsets] = createSignal<Offsets>(read(), {
      equals: shallowEqual,
    });
    const update = (next = read()) => setOffsets(next);

    return {
      renderer: node,
      scroller: target,
      horizontal: axis,
      offsets,
      update,
    };
  });

  const elements = new Map<string, HTMLElement>();
  const [elementsUpdated, updateElements] = createSignal(undefined, {
    equals: false,
    ownedWrite: true,
  });
  let observer: ResizeObserver | undefined;

  createEffect(
    () => props.itemSize == null,
    (measure) => {
      if (!measure) return;
      // Measuring shorter rows can add more observed rows at the same DOM
      // depth. Wait for the next frame to avoid a ResizeObserver loop.
      const task = createTask();
      observer = new ResizeObserver(() => {
        task.run(() => updateElements(undefined));
      });
      for (const element of elements.values()) {
        observer.observe(element, elementObserverOptions);
      }

      return () => {
        task.cancel();
        observer?.disconnect();
        observer = undefined;
      };
    },
  );

  const itemIndices = createMemo(() => {
    const indices = new Map<string, number>();
    const sizedItems = new Set<string>();
    let hasGroups = false;
    if (props.itemSize != null) {
      return { indices, sizedItems, hasGroups };
    }

    const list = items();
    const id = baseId();
    const length = getItemsLength(list);
    for (let index = 0; index < length; index += 1) {
      const item = getItem(list, index);
      const itemId = getItemId(item, index, id);
      indices.set(itemId, index);

      const object = getItemObject(item);
      if (object.items?.length) {
        hasGroups = true;
      }
      if (object.style || object.items || object.element) {
        sizedItems.add(itemId);
      }
    }

    return { indices, sizedItems, hasGroups };
  });

  const computeData = (data: Data) =>
    getData({
      ...itemIndices(),
      items: items(),
      data,
      gap: gap(),
      elements,
      horizontal: horizontal(),
      paddingStart: paddingStart(),
      estimatedItemSize: estimatedItemSize(),
    });

  const initialData = untrack(() => {
    const cached: Data = parent()?.childrenData.get(baseId()) ?? {
      indices: new Map(),
      sizes: new Map(),
      averageSize: 0,
      estimatedItemSize: 0,
      gap: 0,
      paddingStart: 0,
      start: new Float64Array(),
      end: new Float64Array(),
    };
    if (props.itemSize != null) {
      return cached;
    }

    return computeData(cached) ?? cached;
  });

  const [data, setData] = createSignal<Data>(initialData);
  const totalSize = createMemo(() =>
    getItemsEnd({
      baseId: baseId(),
      items: items(),
      data: data(),
      gap: gap(),
      horizontal: horizontal(),
      itemSize: props.itemSize,
      estimatedItemSize: estimatedItemSize(),
      paddingStart: paddingStart(),
      paddingEnd: paddingEnd(),
    }),
  );

  // Restore measured sizes when a nested list returns to the visible range.
  createEffect(
    () => ({ cache: parent()?.childrenData, id: baseId(), data: data() }),
    ({ cache, id, data }) => {
      cache?.set(id, data);
    },
  );

  const [pendingAnchor, setPendingAnchor] = createSignal<PendingAnchor>();
  // Initial layout can take several synchronous passes as nested lists replace
  // estimates with measured sizes. There is no previous position to preserve
  // until those passes finish or a scroll is requested.
  let initialLayout = true;

  createEffect(renderer, (node) => {
    initialLayout = true;
    if (!node) return;

    queueMicrotask(() => {
      initialLayout = false;
    });
  });

  let anchorReleased = false;

  const getAnchorElement = () => {
    if (anchorReleased) return null;
    const anchor = store()?.item(props.unstable_anchorId)?.element;
    if (!anchor) return null;

    for (const [id, element] of elements) {
      if (!element.contains(anchor)) continue;
      if (!data().indices.has(id)) {
        // A nested list may already have recorded this anchor. Its first layout
        // in an ancestor also invalidates that position.
        const firstLayouts = anchorFirstLayouts.get(anchor) ?? 0;
        anchorFirstLayouts.set(anchor, firstLayouts + 1);
        return null;
      }

      return anchor;
    }

    return null;
  };

  // A smooth scroll targets the item's estimated position. Keep that request
  // until scrollend, when measurements may have moved the item away.
  // https://github.com/ariakit/ariakit/issues/7767
  createEffect(
    () => (props.itemSize == null ? view() : undefined),
    (current) => {
      if (!current) return;
      const { renderer, scroller, horizontal, update } = current;
      let cancelScroll: (() => void) | undefined;

      const unsubscribe = subscribeScrollIntoView(
        renderer,
        ({ element, isCurrent }) => {
          initialLayout = false;
          cancelScroll?.();
          const view = getWindow(scroller);
          const style = view.getComputedStyle(scroller);
          if (style.scrollBehavior !== "smooth") return;

          const distance = getRevealDistance(element, scroller, horizontal);
          if (!distance) return;

          const nearest = getScrollingElement(element.parentElement, {
            axis: horizontal ? "x" : "y",
            stopAt: scroller,
          });
          if (nearest !== scroller) return;

          const viewport = getViewport(scroller);
          if (!viewport) return;

          let idleTimeout = 0;

          const onScroll = () => {
            view.clearTimeout(idleTimeout);
            // Older engines have no scrollend event. Allow a 100 ms gap in
            // scroll events before correcting the measured item position.
            // https://github.com/ariakit/ariakit/pull/7837#discussion_r4240176150
            idleTimeout = view.setTimeout(onScrollEnd, 100);
          };

          const cancel = () => {
            view.clearTimeout(idleTimeout);
            viewport.removeEventListener("scroll", onScroll);
            viewport.removeEventListener("scrollend", onScrollEnd);
            viewport.removeEventListener("pointerdown", cancel);
          };

          const onScrollEnd = () => {
            cancel();
            if (!isCurrent()) return;
            if (getAnchorElement() !== element) return;

            const nearest = getScrollingElement(element.parentElement, {
              axis: horizontal ? "x" : "y",
              stopAt: scroller,
            });
            if (nearest !== scroller) return;

            const distance = getRevealDistance(element, scroller, horizontal);
            if (!distance) return;

            scroller.scrollTo({
              [horizontal ? "left" : "top"]:
                getScrollOffset(scroller, horizontal) + distance,
              behavior: "instant",
            });
            update();
          };

          // A new move renews the anchor even when its active id is unchanged.
          // https://github.com/ariakit/ariakit/pull/7837#discussion_r4239950657
          anchorReleased = false;
          if ("onscrollend" in viewport) {
            viewport.addEventListener("scrollend", onScrollEnd);
          } else {
            viewport.addEventListener("scroll", onScroll, { passive: true });
          }

          viewport.addEventListener("pointerdown", cancel, { passive: true });
          cancelScroll = cancel;
          return cancel;
        },
      );

      return () => {
        cancelScroll?.();
        unsubscribe();
      };
    },
  );

  // An adjustment during a user's scroll would compete with that gesture.
  createEffect(
    () => ({
      anchorId: props.unstable_anchorId,
      scroller: scroller(),
      itemSize: props.itemSize,
    }),
    ({ anchorId, scroller, itemSize }) => {
      // A renderer with a fixed item size does not measure, so it never
      // anchors.
      if (itemSize != null) return;
      if (anchorId == null) return;
      if (!scroller) return;

      const viewport = getViewport(scroller);
      if (!viewport) return;

      anchorReleased = false;

      const release = () => {
        anchorReleased = true;
      };

      viewport.addEventListener("wheel", release, { passive: true });
      viewport.addEventListener("touchmove", release, { passive: true });

      return () => {
        viewport.removeEventListener("wheel", release);
        viewport.removeEventListener("touchmove", release);
      };
    },
  );

  createEffect(
    () => {
      if (props.itemSize != null) return;
      elementsUpdated();
      return computeData(data());
    },
    (nextData) => {
      if (!nextData) return;
      // Save the position before applying sizes that can move the anchor.
      const anchor = !initialLayout && untrack(getAnchorElement);
      const current = untrack(view);
      if (anchor && current) {
        const { scroller: target, horizontal } = current;
        setPendingAnchor({
          data: nextData,
          element: anchor,
          scroller: target,
          scrollOffset: getScrollOffset(target, horizontal),
          position: getAnchorPosition(anchor, target, horizontal),
          firstLayouts: anchorFirstLayouts.get(anchor) ?? 0,
        });
      }

      setData(nextData);
    },
  );

  // Check the anchor after the new positions have reached the DOM.
  // https://github.com/ariakit/ariakit/issues/7628
  createEffect(data, (data) => {
    const anchor = untrack(pendingAnchor);
    if (anchor?.data !== data) return;

    setPendingAnchor(undefined);
    const current = untrack(view);
    if (!current) return;
    if (current.scroller !== anchor.scroller) return;

    const { horizontal } = current;
    const { element, scroller: anchorScroller, position: previous } = anchor;
    if (!element.isConnected) return;

    const firstLayouts = anchorFirstLayouts.get(element) ?? 0;
    if (firstLayouts !== anchor.firstLayouts) return;

    const scrollStart = getScrollOffset(anchorScroller, horizontal);
    const scrollSize = horizontal
      ? anchorScroller.clientWidth
      : anchorScroller.clientHeight;
    const tolerance = getScrollTolerance(anchorScroller);

    const wasInViewAt = (scrollOffset: number) => {
      return (
        previous.start >= scrollOffset - tolerance &&
        previous.end <= scrollOffset + scrollSize + tolerance
      );
    };

    // Only an anchor that was fully in view stays in view. A scroll to an
    // anchor that was out of view, or that the user left partly in view, would
    // move the items that the user is looking at. The scroll position from the
    // measurement counts too, because the browser moves the scroll position
    // back when the new sizes make the content end before it.
    const wasInView =
      wasInViewAt(anchor.scrollOffset) || wasInViewAt(scrollStart);
    if (wasInView) {
      const distance = getRevealDistance(element, anchorScroller, horizontal);
      // A nearer ancestor can start to scroll before the resize observer runs,
      // for example a popup that the measured items no longer fit in. Only
      // scrolling on this renderer's axis blocks its correction. Stop at the
      // selected container, which can intentionally hide overflow on this axis
      // while scrolling on the other.
      const nearestScroller =
        distance &&
        getScrollingElement(element.parentElement, {
          axis: horizontal ? "x" : "y",
          stopAt: anchorScroller,
        });
      if (distance && nearestScroller === anchorScroller) {
        // Scroll only the scroll element of this renderer. A native
        // `scrollIntoView` would also scroll the ancestors, such as a page that
        // the user scrolled away from this list. The target is a position,
        // because Safari adds up the fractions of relative scroll distances
        // that it gets before it renders the next frame.
        anchorScroller.scrollTo({
          [horizontal ? "left" : "top"]: scrollStart + distance,
          behavior: "instant",
        });
      }
    }

    // The scroll event arrives on a later frame. Until then, the visible items
    // would be calculated from the new sizes and the previous scroll position.
    const scrollOffset = getScrollOffset(anchorScroller, horizontal);
    if (scrollOffset === anchor.scrollOffset) return;
    current.update();
  });

  const getItemOffset = (index: number, prop: "start" | "end" = "start") => {
    const itemSize = props.itemSize;
    if (itemSize != null) {
      const start = itemSize * index + gap() * index + paddingStart();
      return prop === "start" ? start : start + itemSize;
    }

    const item = getItem(items(), index);
    const itemId = getItemId(item, index, baseId());
    const layout = data();
    const position = layout.indices.get(itemId);
    return position == null ? 0 : (layout[prop][position] ?? 0);
  };

  const defaultVisibleIndices = createMemo<number[]>(
    (previous) => {
      // Apply the measured sizes to the current rows first. Measuring a new
      // window at the old scroll offset would include rows the user never sees.
      if (previous && pendingAnchor()) {
        return previous;
      }

      const current = view()?.offsets();
      const list = items();
      const length = getItemsLength(list);
      if (!current?.end || (!data().indices.size && props.itemSize == null)) {
        if (previous) {
          return previous;
        }

        const count = props.initialItems ?? 0;

        return Array.from(
          { length: Math.min(length, Math.abs(count)) },
          (_, index) => (count < 0 ? length - index - 1 : index),
        );
      }

      // After filtering, the old layout has no offsets for restored rows.
      // Searching it would treat every missing offset as zero and mount
      // offscreen rows until the measurement effect publishes the new layout.
      if (props.itemSize == null && data().indices !== itemIndices().indices) {
        return previous ?? [];
      }

      const first = findNearestIndex(list, current.start, getItemOffset);
      let last = first;
      while (last < length && getItemOffset(last) < current.end) {
        last++;
      }

      const extra = last > first ? overscan() : 0;
      const start = Math.max(first - extra, 0);
      const end = Math.min(last + extra, length);
      return Array.from({ length: end - start }, (_, index) => index + start);
    },
    { equals: shallowEqual },
  );

  const visibleIndices = createMemo(
    () => {
      const indices = defaultVisibleIndices();
      if (!props.persistentIndices) {
        return indices;
      }

      const all = new Set(indices);
      for (const index of props.persistentIndices) {
        if (index >= 0) {
          all.add(index);
        }
      }

      return Array.from(all).sort((a, b) => a - b);
    },
    { equals: shallowEqual },
  );

  const renderOnScroll = () => props.renderOnScroll ?? true;
  const renderOnResize = () => props.renderOnResize ?? !!renderOnScroll();

  createEffect(view, (current) => {
    if (!current) return;
    const { renderer, scroller, horizontal } = current;
    const initial = untrack(current.offsets);
    let first = true;
    const observer = new IntersectionObserver(
      () => {
        const next = getOffsets(renderer, scroller, horizontal);
        // A scroll can happen between mount and the observer's first report.
        // Don't let this initial notification bypass renderOnScroll.
        if (first) {
          first = false;
          if (
            renderOnScroll() !== true &&
            !hasMoved(next, initial, scroller) &&
            next.end - next.start === initial.end - initial.start
          )
            return;
        }

        current.update(next);
      },
      {
        root: scroller === getViewport(scroller) ? scroller : null,
      },
    );
    observer.observe(renderer);

    return () => observer.disconnect();
  });

  createEffect(
    () => renderOnScroll() && view(),
    (current) => {
      if (!current) return;
      const viewport = getViewport(current.scroller);
      if (!viewport) return;

      const task = createTask();

      const onScroll = (event: Event) => {
        task.run(() => {
          if (isFalsyBooleanCallback(renderOnScroll(), event)) return;
          current.update();
        });
      };

      viewport.addEventListener("scroll", onScroll, { passive: true });

      return () => {
        task.cancel();
        viewport.removeEventListener("scroll", onScroll);
      };
    },
  );

  createEffect(
    () => renderOnResize() && view(),
    (current) => {
      if (!current) return;
      const { scroller, update } = current;
      const viewport = getViewport(scroller);
      if (!viewport) return;

      const task = createTask();

      const onResize = () => {
        task.run(() => {
          if (isFalsyBooleanCallback(renderOnResize(), scroller)) return;
          update();
        });
      };

      if (viewport === scroller) {
        let firstRun = true;
        const observer = new ResizeObserver(() => {
          if (!firstRun) {
            onResize();
          }
          firstRun = false;
        });
        observer.observe(scroller);

        return () => {
          task.cancel();
          observer.disconnect();
        };
      }

      viewport.addEventListener("resize", onResize, { passive: true });

      return () => {
        task.cancel();
        viewport.removeEventListener("resize", onResize);
      };
    },
  );

  // A list can move within the scroller without a scroll or resize, such as
  // when a panel above it collapses. Watch the range, excluding any persistent
  // items. If a scroll can skip rendering, wait for the space after overscan.
  // https://github.com/ariakit/ariakit/issues/9063
  const boundaries = createMemo(
    () => {
      const canSkipRender =
        renderOnScroll() !== true || renderOnResize() !== true;
      const extra = canSkipRender ? 0 : overscan();
      const indices = defaultVisibleIndices();
      const length = getItemsLength(items());
      const start = indices[0] ?? 0;
      const end = (indices[indices.length - 1] ?? -1) + 1;
      const previous = Math.min(start - 1 + extra, length - 1);
      const next = Math.max(end - extra, 0);

      return {
        canSkipRender,
        previousEnd: start > 0 ? getItemOffset(previous, "end") : null,
        nextStart: end < length ? getItemOffset(next) : null,
        totalSize: totalSize(),
        current: view(),
      };
    },
    { equals: shallowEqual },
  );

  createEffect(
    boundaries,
    ({ current, previousEnd, nextStart, totalSize, canSkipRender }) => {
      if (!current) return;
      const { renderer, scroller, horizontal } = current;

      const onEnter = () => {
        const next = getOffsets(renderer, scroller, horizontal);
        if (canSkipRender && !hasMoved(next, current.offsets(), scroller))
          return;
        current.update(next);
      };

      const params = { renderer, scroller, horizontal, onEnter };
      const cleanups: Array<() => void> = [];
      if (previousEnd != null) {
        // A hidden renderer has no size yet.
        const size = getElementSize(renderer, horizontal) || totalSize;
        const distance = size - previousEnd;
        cleanups.push(
          observeShiftedView({ ...params, direction: 1, distance }),
        );
      }
      if (nextStart != null) {
        const distance = nextStart;
        cleanups.push(
          observeShiftedView({ ...params, direction: -1, distance }),
        );
      }

      return () => {
        for (const cleanup of cleanups) {
          cleanup();
        }
      };
    },
  );

  interface Row {
    id: string;
    item: RawItemProps<T>;
    index: number;
  }

  const rows = createMemo<Row[]>((previous) => {
    const byIndex = new Map(previous?.map((row) => [row.index, row]));
    const rows: Row[] = [];
    for (const index of visibleIndices()) {
      const item = getItem(items(), index);
      if (!item) continue;

      const id = getItemId(item, index, baseId());
      const prev = byIndex.get(index);
      rows.push(
        prev?.item === item && prev.id === id ? prev : { id, item, index },
      );
    }

    return rows;
  });

  const createItemProps = (row: () => Row) => {
    // The key owns the DOM registration. Reading the id from the node here
    // would depend on Solid's attribute/ref order.
    const id = untrack(row).id;
    let element: HTMLElement | undefined;

    const ref = (node: HTMLElement) => {
      if (element === node) return;
      if (element) {
        observer?.unobserve(element);
      }
      element = node;
      elements.set(id, node);
      observer?.observe(node, elementObserverOptions);
      if (observer) {
        updateElements(undefined);
      }
    };

    onCleanup(() => {
      if (!element) return;
      observer?.unobserve(element);
      if (elements.get(id) === element) {
        elements.delete(id);
      }
    });

    // The row can move or receive new data without remounting its children.
    // Supply a live view of both the item and its layout.
    const itemProps = merge(() => row().item, {
      id,
      ref,
      get index() {
        return row().index;
      },
      get style(): JSX.CSSProperties {
        const { item, index } = row();
        const offset = `${getItemOffset(index)}px`;
        const { width, height, ...style } = getItemObject(item).style ?? {};
        const size = props.itemSize;
        const result: JSX.CSSProperties = {
          ...style,
          position: "absolute",
          left: horizontal() ? offset : "0px",
          top: horizontal() ? "0px" : offset,
        };
        if (width != null) {
          result.width = typeof width === "number" ? `${width}px` : width;
        }
        if (height != null) {
          result.height = typeof height === "number" ? `${height}px` : height;
        }
        if (size != null) {
          result[horizontal() ? "width" : "height"] = `${size}px`;
        }

        return result;
      },
    });

    return itemProps as ItemProps<T>;
  };

  const providerValue: CollectionRendererContextValue = {
    get store() {
      return store();
    },
    get orientation() {
      return orientation();
    },
    get overscan() {
      return overscan();
    },
    get scroller() {
      return explicitScroller();
    },
    childrenData: new Map(),
  };

  const wrapInstance: WrapInstance = (render) => {
    if (!isServer) {
      onCleanup(() => setElement(undefined));
    }

    return (
      <CollectionRendererContext value={providerValue}>
        {props.wrapInstance ? props.wrapInstance(render) : render()}
      </CollectionRendererContext>
    );
  };

  const rest = omit(
    props,
    "store",
    "items",
    "initialItems",
    "gap",
    "itemSize",
    "estimatedItemSize",
    "overscan",
    "orientation",
    "padding",
    "paddingStart",
    "paddingEnd",
    "persistentIndices",
    "scrollElement",
    "renderOnScroll",
    "renderOnResize",
    "unstable_anchorId",
    "children",
  );

  return merge(rest, {
    get id() {
      return baseId();
    },
    get ref() {
      return ref();
    },
    get style(): JSX.CSSProperties | string {
      const property = horizontal() ? "width" : "height";
      const size = `${totalSize()}px`;
      const style = props.style;
      if (typeof style === "string") {
        return `flex:none;position:relative;${property}:${size};${style}`;
      }

      return { flex: "none", position: "relative", [property]: size, ...style };
    },
    wrapInstance,
    get children() {
      return (
        <Show when={props.children} keyed>
          {(renderItem) => (
            <For each={rows()} keyed={(row) => row.id}>
              {(row) => renderItem(createItemProps(row))}
            </For>
          )}
        </Show>
      );
    },
  });
}

/**
 * Renders a collection's visible items, including overscan and persistent
 * items.
 */
export function CollectionRenderer<T extends Item = any>(
  props: CollectionRendererProps<T>,
) {
  return createInstance(TagName, useCollectionRenderer(props));
}

export const getCollectionRendererItem = getItem;
export const getCollectionRendererItemId = getItemId;

export type CollectionRendererItemObject = ItemObject;
export type CollectionRendererItem = Item;
export type CollectionRendererBaseItemProps = BaseItemProps;
export type CollectionRendererItemProps<
  T extends Item,
  P extends BaseItemProps = BaseItemProps,
> = ItemProps<T, P>;

export interface CollectionRendererOptions<
  T extends Item = any,
> extends Options<TagName> {
  /**
   * Object returned by the
   * [`useCollectionStore`](https://ariakit.com/reference/use-collection-store)
   * hook. If not provided, the closest
   * [Collection](https://ariakit.com/components/collection) component's context
   * will be used.
   *
   * The store
   * [`items`](https://ariakit.com/reference/use-collection-store#items) state
   * will be used to render the items if the
   * [`items`](https://ariakit.com/reference/collection-items#items) prop is not
   * provided.
   */
  store?: CollectionStore<
    T extends CollectionStoreItem ? T : CollectionStoreItem
  >;
  /**
   * All items to be rendered. This prop can be either a memoized array of items
   * or a number representing the total number of items to be rendered.
   *
   * When passing an array, each item can be either a primitive value or an
   * object. If it's a primitive value, an object with the `value` property will
   * be automatically created for each item and passed as an argument to the
   * function that renders the item. If it's an object, the entire object will
   * be passed.
   *
   * The item object can have any shape, but some **optional** properties have
   * particular functions:
   * - `id`: The same as the HTML attribute. If not provided, one will be
   *   generated automatically.
   * - `style`: The same as the HTML attribute. This will be merged with the
   *   styles generated by the component for each item. If the `width` or
   *   `height` properties are explicitly provided here, they will be used to
   *   calculate the item's size. This is useful when rendering items with known
   *   variable sizes.
   * - `items`: An array of items to be rendered as children of this item. This
   *   is useful when rendering nested items. This property is recommended when
   *   rendering nested items because it will help the parent renderer calculate
   *   the size and position of the nested items.
   *
   * Also, When rendering nested renderers, you can optionally include props
   * like `gap`, `orientation`, `itemSize`, `estimatedItemSize`, `padding`,
   * `paddingStart`, and `paddingEnd`. These props will help the parent renderer
   * calculate the size and position of the nested renderers.
   */
  items?: Items<T>;
  /**
   * The element whose viewport determines which items are rendered. By default,
   * the closest scrolling ancestor is used.
   *
   * The element must be a scrolling ancestor in the same document. If a
   * function is provided, it will be called with the renderer element as an
   * argument. Explicit values are inherited by nested renderers using the same
   * store unless they provide their own. If neither this renderer nor a
   * same-store ancestor provides a value, the renderer detects its closest
   * scrolling ancestor.
   *
   * Viewport-driven rendering is disabled while this value resolves to `null`.
   */
  scrollElement?:
    | HTMLElement
    | { current: HTMLElement | null }
    | ((renderer: HTMLElement) => HTMLElement | null)
    | null;
  /**
   * Whether the items should be rendered when the scroll element is scrolled.
   * @default true
   */
  renderOnScroll?: BooleanOrCallback<Event>;
  /**
   * Whether the items should be rendered when the scroll element is resized.
   * @default true
   */
  renderOnResize?: BooleanOrCallback<Element>;
  /**
   * The number of items to render initially. Can be set to a negative number to
   * render items from the end of the list.
   * @default 0
   */
  initialItems?: number;
  /**
   * Whether the items should be rendered vertically or horizontally.
   * @default "vertical"
   */
  orientation?: "vertical" | "horizontal";
  /**
   * The fixed size of each item in pixels. If not provided, the size will be
   * automatically calculated.
   */
  itemSize?: number;
  /**
   * The estimated size of each item in pixels. This is used to calculate the
   * initial size of the items before they are rendered.
   * @default 40
   */
  estimatedItemSize?: number;
  /**
   * The gap between each item in pixels.
   * @default 0
   */
  gap?: number;
  /**
   * The number of items to render before and after the visible items.
   * @default 1
   */
  overscan?: number;
  /**
   * The item indices that should always be rendered.
   */
  persistentIndices?: readonly number[];
  /**
   * The id of the item that stays in view in the scroll element when the
   * measured sizes of other items move it.
   * @deprecated
   * @private
   */
  unstable_anchorId?: string | null;
  /**
   * The padding between the items and the container in pixels. This value will
   * be used for both the `paddingStart` and `paddingEnd` props, if they are not
   * explicitly provided.
   *
   * In a horizontal list without `itemSize`, see the `paddingEnd` prop for the
   * width of the last item.
   * @default 0
   */
  padding?: number;
  /**
   * The padding between the items and the container's start edge in pixels.
   * This value will override the `padding` prop if it is explicitly provided.
   * @default 0
   */
  paddingStart?: number;
  /**
   * The padding between the items and the container's end edge in pixels. This
   * value will override the `padding` prop if it is explicitly provided.
   *
   * In a horizontal list without `itemSize`, a last item without a width of its
   * own may need many updates to reach its full width. To avoid this, set its
   * width to `max-content`. The item then ignores the width of the list. If the
   * renderer element has a limited width, such as `max-width: 100%`, set a
   * width that fits instead.
   * @default 0
   */
  paddingEnd?: number;
  /**
   * Receives reactive item props. Read them in JSX so measurements can update
   * the row without replacing its element.
   * @example
   * ```jsx
   * <CollectionRenderer items={items}>
   *   {(item) => (
   *     <div id={item.id} ref={item.ref} style={item.style}>
   *       {item.label}
   *     </div>
   *   )}
   * </CollectionRenderer>
   * ```
   */
  children?: (item: ItemProps<T>) => JSX.Element;
}

export type CollectionRendererProps<T extends Item = any> = Props<
  TagName,
  CollectionRendererOptions<T>
>;
