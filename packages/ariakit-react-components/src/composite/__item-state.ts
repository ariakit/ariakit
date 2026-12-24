import { subscribe } from "@ariakit/store";
import { chain, noop } from "@ariakit/utils";
import type { ContextType } from "react";
import * as React from "react";
import { createContext, useCallback, useContext } from "react";
import { useSyncExternalStore } from "use-sync-external-store/shim";
import type { CompositeRowContext } from "./composite-context.tsx";
import type {
  CompositeStore,
  CompositeStoreItem,
  CompositeStoreState,
} from "./composite-store.ts";

type ActiveId = CompositeStoreState["activeId"];

// React 17 doesn't have this hook, and the shim ignores the server snapshot
// there, so the items can't tell that they render on the server or hydrate.
const hasServerSnapshot = !!{ ...React }.useSyncExternalStore;

interface PendingCompositeElement {
  store: CompositeStore;
  /** Whether the store hasn't received the element yet. */
  pending: boolean;
}

/**
 * The element that the closest `Composite` is about to publish. The store
 * receives it one commit after the items mount, so this lets rows and items
 * know in the first render that it's coming.
 */
export const PendingCompositeElementContext =
  createContext<PendingCompositeElement | null>(null);

// Store hooks can return wrapper objects that share the same core store.
export function isSameStore(
  store?: CompositeStore | null,
  otherStore?: CompositeStore | null,
) {
  if (!store) return false;
  if (!otherStore) return false;
  return store.getState === otherStore.getState;
}

/**
 * How the items of a composite take part in the tab order:
 * - `all`: All of them are tabbable.
 * - `none`: None of them is tabbable.
 * - `roving`: Only the active one is, besides the ones with the `tabbable`
 *   prop.
 * - `pending`: The store doesn't have the items yet, so each item resolves the
 *   mode with `getPendingItemMode`.
 */
type TabbableMode = "all" | "none" | "roving" | "pending";

function getTabbableMode(store: CompositeStore): TabbableMode {
  const state = store.getState();
  // The composite element is published in a layout effect, one commit after the
  // items mount, while rendered items are published once the items'
  // registration effects flush. Both are empty before hydration and on the
  // first commit. Both conditions are necessary: a composite store may never
  // get a composite element, and its items must still roam.
  if (!state.compositeElement && !state.renderedItems.length) return "pending";
  if (state.virtualFocus) return "none";
  if (!state.renderedItems.length) return "pending";
  if (state.activeId === null) return "roving";
  // If activeId refers to an item that's disabled or not connected to the DOM,
  // we make all items tabbable so users can tab into the composite widget. Once
  // the activeId is valid, we restore the roving tabindex. See
  // https://github.com/ariakit/ariakit/issues/3232
  // https://github.com/ariakit/ariakit/issues/4129
  const item = store.item(state.activeId);
  if (item?.disabled) return "all";
  if (!item?.element) return "all";
  return "roving";
}

interface GetPendingItemModeParams {
  store: CompositeStore;
  pendingElement: PendingCompositeElement | null;
  shouldRegisterItem: boolean;
}

/**
 * Returns the mode that an item uses while the store doesn't have the items. If
 * it's the mode that the store is going to have, the item doesn't render again
 * after it mounts.
 */
function getPendingItemMode({
  store,
  pendingElement,
  shouldRegisterItem,
}: GetPendingItemModeParams): TabbableMode {
  // The store may never leave the pending mode without registered items.
  if (!shouldRegisterItem) return "all";
  // Components such as Dialog and TabPanel look for a tabbable element before
  // the store has the items. The items can only leave the tab order this early
  // if the composite element around them is the tab stop. It may be somewhere
  // else, such as the input of a combobox list.
  if (!isSameStore(store, pendingElement?.store)) return "all";
  const { virtualFocus, activeId } = store.getState();
  if (virtualFocus) return "none";
  if (activeId === null) return "roving";
  // One of the items is going to be the tab stop, but it isn't known which one.
  return "all";
}

interface ItemObserver {
  activeId: ActiveId;
  mode?: TabbableMode;
  listeners: Map<ActiveId, Set<() => void>>;
  unsubscribe: () => void;
}

const itemObservers = new WeakMap<CompositeStore["getState"], ItemObserver>();

function getItemObserver(store: CompositeStore) {
  // Wrapper objects of the same core store share the observer.
  // oxlint-disable-next-line typescript/unbound-method -- identity key, never called
  return itemObservers.get(store.getState);
}

function createItemObserver(store: CompositeStore) {
  const listeners: ItemObserver["listeners"] = new Map();
  const notify = (id: ActiveId) => {
    const itemListeners = listeners.get(id);
    if (!itemListeners) return;
    for (const listener of itemListeners) {
      listener();
    }
  };
  const observer: ItemObserver = {
    activeId: store.getState().activeId,
    mode: getTabbableMode(store),
    listeners,
    unsubscribe: subscribe(
      store,
      [
        "activeId",
        "compositeElement",
        "renderedItems",
        "virtualFocus",
        "items",
      ],
      ({ activeId }) => {
        const { activeId: previousActiveId, mode: previousMode } = observer;
        observer.activeId = activeId;
        observer.mode = getTabbableMode(store);
        if (observer.mode !== previousMode) {
          for (const id of listeners.keys()) {
            notify(id);
          }
          return;
        }
        if (activeId === previousActiveId) return;
        notify(previousActiveId);
        notify(activeId);
      },
    ),
  };
  // oxlint-disable-next-line typescript/unbound-method -- identity key, never called
  itemObservers.set(store.getState, observer);
  return observer;
}

/**
 * Calls the listener when the state of the item with the given id may have
 * changed. All the items share one store subscription. Otherwise, each move
 * would call every item, although it only changes two of them.
 */
function observeItem(
  store: CompositeStore,
  id: string | undefined,
  listener: () => void,
) {
  const observer = getItemObserver(store) ?? createItemObserver(store);
  const { listeners, unsubscribe } = observer;
  const itemListeners = listeners.get(id) ?? new Set();
  listeners.set(id, itemListeners);
  itemListeners.add(listener);
  return () => {
    itemListeners.delete(listener);
    if (itemListeners.size) return;
    listeners.delete(id);
    if (listeners.size) return;
    unsubscribe();
    // oxlint-disable-next-line typescript/unbound-method -- identity key, never called
    itemObservers.delete(store.getState);
  };
}

const activeFlag = 1;
const tabbableFlag = 2;

interface UseItemStateParams {
  store?: CompositeStore;
  id?: string;
  tabbable?: boolean;
  shouldRegisterItem?: boolean;
}

/**
 * Returns whether the item is active and whether it's in the tab order.
 */
export function useItemState({
  store,
  id,
  tabbable = false,
  shouldRegisterItem = true,
}: UseItemStateParams) {
  const pendingElement = useContext(PendingCompositeElementContext);

  const subscribeItem = useCallback(
    (listener: () => void) => {
      if (!store) return noop;
      return observeItem(store, id, listener);
    },
    [store, id],
  );

  // A number, so the snapshot is stable without caching an object.
  const getItemFlags = (isServerSnapshot: boolean) => {
    if (!store) return tabbableFlag;
    const { activeId } = store.getState();
    let mode = getTabbableMode(store);
    const observer = getItemObserver(store);
    const isObserverStale =
      observer?.mode !== mode || observer.activeId !== activeId;
    if (observer && isObserverStale) {
      // This item can render with a state that the observer hasn't seen, such
      // as when another store listener renders first, or when an item registers
      // before the store publishes it. Make the next store update notify all
      // items in case the state changes again in the meantime.
      observer.mode = undefined;
    }
    if (isServerSnapshot) {
      // The HTML from the server has all the items in the tab order. Items that
      // hydrate after the composite, such as inside a Suspense boundary, must
      // match it too. Otherwise, React never removes them from the tab order.
      mode = "all";
    } else if (mode === "pending") {
      mode = hasServerSnapshot
        ? getPendingItemMode({ store, pendingElement, shouldRegisterItem })
        : "all";
    }
    const isActive = activeId === id;
    const isTabbable =
      mode === "all" || (mode === "roving" && (tabbable || isActive));
    return (isActive ? activeFlag : 0) | (isTabbable ? tabbableFlag : 0);
  };

  const flags = useSyncExternalStore(
    subscribeItem,
    () => getItemFlags(false),
    () => getItemFlags(true),
  );

  return {
    isActiveItem: !!(flags & activeFlag),
    isTabbable: !!(flags & tabbableFlag),
  };
}

type RowPositions = Map<string | undefined, Map<string, number>>;
const rowPositionsByItems = new WeakMap<CompositeStoreItem[], RowPositions>();

function getRowPositions(store: CompositeStore, items: CompositeStoreItem[]) {
  const cached = rowPositionsByItems.get(items);
  if (cached) return cached;
  const rowPositions: RowPositions = new Map();
  for (const item of items) {
    // The list can still have items that unregistered through another connected
    // store.
    if (!store.item(item.id)) continue;
    let positions = rowPositions.get(item.rowId);
    if (!positions) {
      positions = new Map();
      rowPositions.set(item.rowId, positions);
    }
    positions.set(item.id, positions.size);
  }
  rowPositionsByItems.set(items, rowPositions);
  return rowPositions;
}

/**
 * Returns the position of an item among the items of the same row, or `-1`. All
 * the items of a grid need their position when the list changes, so the
 * positions are computed once for each list.
 */
function getItemIndexInRow(store: CompositeStore, id?: string, rowId?: string) {
  if (!id) return -1;
  const { renderedItems } = store.getState();
  return getRowPositions(store, renderedItems).get(rowId)?.get(id) ?? -1;
}

const outsideRow = -3;
const unknownIndex = -2;

interface UseRowStateParams {
  store?: CompositeStore;
  row: ContextType<typeof CompositeRowContext>;
  id?: string;
  rowId?: string;
  /** Whether the item has attributes that depend on its position in the row. */
  needsIndex: boolean;
  shouldRegisterItem?: boolean;
}

/**
 * Returns whether the item is part of the row that wraps it, and its position
 * in this row, which is only known after the store publishes the items.
 */
export function useRowState({
  store,
  row,
  id,
  rowId,
  needsIndex,
  shouldRegisterItem = true,
}: UseRowStateParams) {
  const rowStore = row?.store;
  const hasRowStore = isSameStore(store, rowStore);
  const hasCompositeElement = !!row?.hasCompositeElement;

  const subscribeRow = useCallback(
    (listener: () => void) => {
      if (!store) return noop;
      if (!rowStore) return noop;
      // The row already follows the composite element of its store.
      if (hasRowStore && !needsIndex) return noop;
      const unsubscribe = subscribe(
        store,
        needsIndex
          ? ["compositeElement", "renderedItems"]
          : ["compositeElement"],
        listener,
      );
      // The store keeps one registration for each listener, so a second one
      // would replace the keys above.
      if (hasRowStore) return unsubscribe;
      return chain(
        unsubscribe,
        subscribe(rowStore, ["compositeElement"], listener),
      );
    },
    [store, rowStore, hasRowStore, needsIndex],
  );

  const getSnapshot = () => {
    if (!store) return outsideRow;
    if (!rowStore) return outsideRow;
    const { compositeElement, renderedItems } = store.getState();
    if (hasRowStore) {
      if (!hasCompositeElement) return outsideRow;
    } else {
      // With different stores, such as in nested composites, the row is only
      // relevant if both stores have the same composite element.
      const rowCompositeElement = rowStore.getState().compositeElement;
      if (!rowCompositeElement) return outsideRow;
      if (rowCompositeElement !== compositeElement) return outsideRow;
    }
    if (!needsIndex) return unknownIndex;
    // Unregistered items can't wait for the list, because it may never have
    // items.
    const isReady = shouldRegisterItem
      ? renderedItems.length
      : compositeElement;
    if (!isReady) return unknownIndex;
    return getItemIndexInRow(store, id, rowId || row.id);
  };

  const index = useSyncExternalStore(subscribeRow, getSnapshot, getSnapshot);

  return {
    isInRow: index !== outsideRow,
    index: index === outsideRow || index === unknownIndex ? undefined : index,
  };
}
