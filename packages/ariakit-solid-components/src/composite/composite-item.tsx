import {
  callEvent,
  createInstance,
  createMergedRef,
} from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import { subscribe } from "@ariakit/store";
import {
  getActiveElement,
  getScrollingElement,
  getTextboxSelection,
  getTextboxValue,
  getWindow,
  isButton,
  isFocusable,
  isTextbox,
  isTextField,
  isPortalEvent,
  isSelfTarget,
  disabledFromProps,
  warnOnce,
} from "@ariakit/utils";
import type { BooleanOrCallback } from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import {
  createRenderEffect,
  createSignal,
  createUniqueId,
  merge,
  omit,
  onCleanup,
} from "solid-js";
import type { CollectionItemOptions } from "../collection/collection-item.tsx";
import { useCollectionItem } from "../collection/collection-item.tsx";
import type { CommandOptions } from "../command/command.tsx";
import { useCommand } from "../command/command.tsx";
import { useItemState, useRowState } from "./__item-state.ts";
import { useCompositeScopedContext } from "./composite-context.tsx";
import type { CompositeStore } from "./composite-store.ts";
import {
  callFocusEvent,
  focusSilently,
  getEnabledItem,
  isItem,
  markItemMounted,
  markItemUnmounting,
  selectTextField,
  usePresentItem,
} from "./utils.ts";

const TagName = "button";
type TagName = typeof TagName;
type HTMLType = HTMLElementTagNameMap[TagName];
type KeyEvent = Parameters<JSX.EventHandler<HTMLType, KeyboardEvent>>[0];
type Focus = Parameters<JSX.FocusEventHandler<HTMLType, FocusEvent>>[0];

function isEditableElement(element: HTMLElement) {
  if (isTextbox(element)) return true;
  return element.tagName === "INPUT" && !isButton(element);
}

function getNextPageOffset(scrollingElement: Element, pageUp = false) {
  const height = scrollingElement.clientHeight;
  const { top } = scrollingElement.getBoundingClientRect();

  // Calculates the size of the page based on the scrolling element's height.
  // This is similar to how browsers calculate the scroll position when pressing
  // spacebar, page up, or page down.
  const pageSize = Math.max(height * 0.875, height - 40) * 1.5;
  const pageOffset = pageUp ? height - pageSize + top : pageSize + top;
  if (scrollingElement.tagName === "HTML") {
    return pageOffset + scrollingElement.scrollTop;
  }

  return pageOffset;
}

function getItemOffset(itemElement: Element, pageUp = false) {
  const { top } = itemElement.getBoundingClientRect();
  if (pageUp) {
    // PageUp is always the inverse of PageDown. On PageDown, we consider only
    // the top offset of the element. On PageUp we need to add the height of the
    // element as well so we consider the bottom of it.
    return top + itemElement.clientHeight;
  }

  return top;
}

function findNextPageItemId(
  element: Element,
  store?: CompositeStore,
  next?: CompositeStore["next"],
  pageUp = false,
) {
  if (!store) return;
  if (!next) return;

  const { renderedItems } = store.getState();
  const scrollingElement = getScrollingElement(element);
  if (!scrollingElement) return;

  const nextPageOffset = getNextPageOffset(scrollingElement, pageUp);
  let id: string | null | undefined;
  let prevDifference: number | undefined;

  // We need to loop through the next items to find the one that is closest to
  // the next page offset.
  for (let i = 0; i < renderedItems.length; i += 1) {
    const previousId = id;
    id = next(i);
    if (!id) break;
    if (id === previousId) continue;

    const itemElement = getEnabledItem(store, id)?.element;
    if (!itemElement) continue;

    const itemOffset = getItemOffset(itemElement, pageUp);
    const difference = itemOffset - nextPageOffset;
    const absDifference = Math.abs(difference);

    // On PageUp, the element is at the next page if the difference between its
    // top offset (plus its height) and the next page offset is less than or
    // equal zero. On PageDown, the difference should be greater than or equal
    // zero.
    if ((pageUp && difference <= 0) || (!pageUp && difference >= 0)) {
      // There may be cases when there's a lot of space between the pages, for
      // example, when there's a lot of disabled items. In this case, the first
      // item in the next page might not be the closest one. So we return the
      // previous item id if its difference is less than the current one.
      if (prevDifference !== undefined && prevDifference < absDifference) {
        id = previousId;
      }
      break;
    }

    prevDifference = absDifference;
  }

  return id;
}

function targetIsAnotherItem(event: FocusEvent, store: CompositeStore) {
  if (isSelfTarget(event)) return false;
  return isItem(store, event.target);
}

export interface CompositeItemOptions<T extends ValidComponent = TagName>
  extends CommandOptions<T>, CollectionItemOptions<T> {
  store?: CompositeStore;
  /** Group this item into a grid row. Defaults to the wrapping CompositeRow. */
  rowId?: string;
  /** Keep this item in the roving tab order when inactive. */
  tabbable?: boolean;
  /**
   * Override the text used for typeahead, or pass an empty string to opt out.
   */
  typeaheadText?: string;
  /** Whether navigation keys move the active item. Defaults to true. */
  moveOnKeyPress?: BooleanOrCallback<
    KeyboardEvent & { currentTarget: HTMLElement }
  >;
  /** Prevent scrolling even at a navigation boundary. */
  preventScrollOnKeyDown?: BooleanOrCallback<
    KeyboardEvent & { currentTarget: HTMLElement }
  >;
  unstable_scrollIntoView?: (element: HTMLElement) => void;
  onBlurCapture?: JSX.FocusEventHandlerUnion<HTMLElement, FocusEvent>;
}

export type CompositeItemProps<T extends ValidComponent = TagName> = Props<
  T,
  CompositeItemOptions<T>
>;

/**
 * Registers a command and controls its participation in keyboard navigation.
 */
export function useCompositeItem<T extends ValidComponent = TagName>(
  props?: CompositeItemProps<T>,
): Props<T>;
export function useCompositeItem(props: CompositeItemProps = {}) {
  const context = useCompositeScopedContext();
  const source = () => props.store ?? context;
  const defaultId = createUniqueId();
  const id = () => props.id || defaultId;
  const { isActiveItem, isTabbable } = useItemState(source, id, props);
  const row = useRowState(source, id, props);

  const [element, setElement] = createSignal<HTMLType>();
  // A nested Focusable can override keyboard accessibility without changing any
  // of this item's props. Only custom renders need to track its marker.
  const [renderedDisabled, setRenderedDisabled] = createSignal(() => {
    if (!props.render) return;
    const node = element();
    if (!node) return;

    const read = () => node.getAttribute("data-truly-disabled");
    const observer = new (getWindow(node).MutationObserver)(() => {
      setRenderedDisabled(read());
    });
    observer.observe(node, { attributeFilter: ["data-truly-disabled"] });
    onCleanup(() => observer.disconnect());

    return read();
  });

  const getItem: NonNullable<CollectionItemOptions["getItem"]> = (item) => {
    const accessible =
      props.accessibleWhenDisabled ?? props["data-truly-disabled"] === "false";
    const disabled =
      disabledFromProps(props) && (props.focusable === false || !accessible);
    const rendered = renderedDisabled();
    const nextItem = {
      ...item,
      rowId: row.rowId(),
      disabled: rendered == null ? disabled : rendered === "true",
      children: item.element?.textContent,
      typeaheadText: props.typeaheadText,
    };

    return props.getItem ? props.getItem(nextItem) : nextItem;
  };

  const present = usePresentItem(source);
  let redirecting = false;
  let cancelRedirect: (() => void) | undefined;

  const onBlurCapture = (event: FocusEvent) => {
    if (callFocusEvent(props.onBlurCapture, event)) return;
    if (!redirecting) return;

    // The item keeps virtual focus during the handoff. Suppress both its
    // delegated blur and the Focusable listener that would clear its ring.
    event.stopImmediatePropagation();
  };

  const ref = createMergedRef(props, setElement);

  createRenderEffect(element, (node) => {
    if (!node) return;
    markItemMounted(node);
    node.addEventListener("focusout", onBlurCapture, true);

    return () => {
      markItemUnmounting(node);
      node.removeEventListener("focusout", onBlurCapture, true);
      cancelRedirect?.();
    };
  });

  const onFocusIn = (event: Focus) => {
    callEvent(props.onFocusIn, event);
    if (callFocusEvent(props.onFocus, event)) return;

    const store = source();
    const itemId = id();
    if (isPortalEvent(event)) return;
    if (!store) return;
    if (!itemId) return;
    if (targetIsAnotherItem(event, store)) return;

    const { virtualFocus, compositeElement } = store.getState();
    store.setActiveId(itemId);
    const { currentTarget, relatedTarget } = event;
    if (isTextbox(currentTarget)) {
      selectTextField(currentTarget);
    }
    if (!isSelfTarget(event)) return;

    const presentMarkedItem = () => {
      if (!store?.item(itemId)) return;
      present({
        id: itemId,
        markedOnly: true,
        requireFocus: true,
        scrollIntoView: props.unstable_scrollIntoView,
      });
    };

    if (!virtualFocus) {
      return presentMarkedItem();
    }
    if (isEditableElement(currentTarget)) return;

    const redirect = (element: HTMLElement) => {
      if (!isFocusable(element)) {
        if (process.env.NODE_ENV !== "production") {
          warnOnce(
            "A composite widget with `virtualFocus` enabled requires a " +
              "focusable composite element. Set the `focusable` prop to " +
              "`true` or the `virtualFocus` option to `false`.",
            element,
          );
        }

        return;
      }

      presentMarkedItem();
      // Only silence the handoff if the composite already had focus.
      redirecting = true;
      if (relatedTarget === element || isItem(store, relatedTarget)) {
        focusSilently(element);
      } else {
        element.focus({ preventScroll: true });
      }

      redirecting = false;
    };

    cancelRedirect?.();
    if (compositeElement?.isConnected) {
      return redirect(compositeElement);
    }
    if (props.shouldRegisterItem === false) return;

    // The item may mount before its composite. A store change also wakes the
    // subscription if the item disappears before its container arrives.
    cancelRedirect = subscribe(store, null, () => {
      if (
        source() !== store ||
        getActiveElement(currentTarget) !== currentTarget
      ) {
        cancelRedirect?.();
        return;
      }

      const state = store.getState();
      if (!state.compositeElement?.isConnected) return;

      cancelRedirect?.();
      if (state.virtualFocus) {
        redirect(state.compositeElement);
      }
    });
  };

  const onFocusOut = (event: Focus) => {
    callEvent(props.onFocusOut, event);
    callFocusEvent(props.onBlur, event);
  };

  const onKeyDown = (event: KeyEvent) => {
    callEvent(props.onKeyDown, event);
    const store = source();
    if (event.defaultPrevented) return;
    if (!isSelfTarget(event)) return;
    if (!store) return;

    const { currentTarget } = event;
    const state = store.getState();
    const item = store.item(id());
    const isGrid = !!item?.rowId;
    const isVertical = state.orientation !== "horizontal";
    const isHorizontal = state.orientation !== "vertical";

    // If the composite element is a text field, the Home and End keys should be
    // performed on the text field, not the composite item, unless the composite
    // is a grid or has a horizontal orientation.
    const canHomeEnd = () => {
      if (isGrid) return true;
      if (isHorizontal) return true;
      if (!state.compositeElement) return true;
      if (!isTextField(state.compositeElement)) return true;
      return false;
    };

    const keyMap = {
      ArrowUp: (isGrid || isVertical) && store.up,
      ArrowRight: (isGrid || isHorizontal) && store.next,
      ArrowDown: (isGrid || isVertical) && store.down,
      ArrowLeft: (isGrid || isHorizontal) && store.previous,
      Home: () => {
        if (!canHomeEnd()) return;
        if (!isGrid || event.ctrlKey) {
          return store.first();
        }
        return store.previous(-1);
      },
      End: () => {
        if (!canHomeEnd()) return;
        if (!isGrid || event.ctrlKey) {
          return store.last();
        }
        return store.next(-1);
      },
      PageUp: () => {
        return findNextPageItemId(currentTarget, store, store.up, true);
      },
      PageDown: () => {
        return findNextPageItemId(currentTarget, store, store.down);
      },
    };
    const action = keyMap[event.key as keyof typeof keyMap];
    if (action) {
      // If the composite item is a textbox, we'll only move focus to the
      // previous/next composite items when the cursor is at the beginning or
      // end of the text. This is to avoid moving focus when the user is
      // navigating through the text. The key map has already discarded arrows
      // that don't apply to the orientation, and grid items accept both axes
      // regardless of it.
      if (isTextbox(currentTarget)) {
        const selection = getTextboxSelection(currentTarget);
        const isLeft = event.key === "ArrowLeft";
        const isRight = event.key === "ArrowRight";
        const isUp = event.key === "ArrowUp";
        const isDown = event.key === "ArrowDown";
        if (isRight || isDown) {
          const { length: valueLength } = getTextboxValue(currentTarget);
          if (selection.end !== valueLength) return;
        } else if ((isLeft || isUp) && selection.start !== 0) return;
      }

      const nextId = action();
      const prevent = props.preventScrollOnKeyDown;
      if (
        (typeof prevent === "function" ? prevent(event) : prevent) ||
        nextId !== undefined
      ) {
        const move = props.moveOnKeyPress;
        if (!(typeof move === "function" ? move(event) : (move ?? true)))
          return;

        event.preventDefault();
        store.move(nextId);
      }
    }
  };

  const rest = omit(
    props,
    "store",
    "rowId",
    "tabbable",
    "typeaheadText",
    "moveOnKeyPress",
    "preventScrollOnKeyDown",
    "getItem",
    "shouldRegisterItem",
    "unstable_scrollIntoView",
    "onFocus",
    "onBlur",
    "onBlurCapture",
  );

  const command = useCommand<TagName>(
    merge(rest, {
      get id() {
        return id();
      },
      get ref() {
        return ref();
      },
      get tabindex() {
        return isTabbable() ? props.tabindex : -1;
      },
      get "data-active-item"() {
        return (
          props["data-active-item"] ?? (isActiveItem() ? "true" : undefined)
        );
      },
      get "aria-setsize"() {
        return row.setSize();
      },
      get "aria-posinset"() {
        return row.posInSet();
      },
      onFocusIn,
      onFocusOut,
      onKeyDown,
    }),
  );

  return useCollectionItem<TagName>(
    merge(command, {
      get store() {
        return source();
      },
      get shouldRegisterItem() {
        return props.shouldRegisterItem;
      },
      getItem,
    }),
  );
}

/** Renders a focusable item in a composite widget. */
export function CompositeItem<T extends ValidComponent = TagName>(
  props: CompositeItemProps<T>,
) {
  return createInstance(TagName, useCompositeItem(props as CompositeItemProps));
}
