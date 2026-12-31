import { useStoreState } from "@ariakit/solid-store";
import { unstable_createKeyedSubscription } from "@ariakit/store";
import { isServer } from "@solidjs/web";
import {
  createContext,
  createMemo,
  createSignal,
  isHydrating,
  onCleanup,
  onSettled,
  untrack,
  useContext,
} from "solid-js";
import type { Accessor } from "solid-js";
import { CompositeRowContext } from "./composite-context.tsx";
import type { CompositeStore, CompositeStoreItem } from "./composite-store.ts";

interface PendingCompositeElement {
  store: CompositeStore;
  /** Whether the store hasn't received the element yet. */
  pending: boolean;
}

/**
 * The element that the closest `Composite` is about to publish. Rows and items
 * can use it before the ref publishes the element.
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
  // A store may never get a composite element. Its items must still roam.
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

const itemSubscription = unstable_createKeyedSubscription({
  storeKeys: [
    "activeId",
    "compositeElement",
    "renderedItems",
    "virtualFocus",
    "items",
  ],
  getState: (store: CompositeStore) => ({
    activeId: store.getState().activeId,
    mode: getTabbableMode(store),
  }),
  getSelector: (id: string | null | undefined) => (state) =>
    state.activeId === id ? `active-${state.mode}` : state.mode,
  // Moving to another item only changes the values of two items, while another
  // mode changes all of them.
  getChangedKeys: (state, prevState) => {
    if (state.mode !== prevState.mode) return;
    return [prevState.activeId, state.activeId];
  },
});

const activeFlag = 1;
const tabbableFlag = 2;

interface ItemProps {
  tabbable?: boolean;
  shouldRegisterItem?: boolean;
  rowId?: string;
  "aria-setsize"?: number | string | false;
  "aria-posinset"?: number | string | false;
}

/** A keyed subscription only wakes the old and new active items on a move. */
export function useItemState(
  source: Accessor<CompositeStore | undefined>,
  id: Accessor<string>,
  props: ItemProps,
) {
  const pendingElement = useContext(PendingCompositeElementContext);
  const [flags, setFlags] = createSignal(
    () => {
      const store = source();
      if (!store) {
        return tabbableFlag;
      }

      const key = id();
      const tabbable = props.tabbable;
      const shouldRegisterItem = props.shouldRegisterItem !== false;

      const read = (current: CompositeStore) => {
        const active = current.getState().activeId === key;
        let mode = getTabbableMode(current);
        if (mode === "pending") {
          mode = getPendingItemMode({
            store: current,
            pendingElement,
            shouldRegisterItem,
          });
        }

        const inOrder =
          mode === "all" || (mode === "roving" && (tabbable || active));
        return (active ? activeFlag : 0) | (inOrder ? tabbableFlag : 0);
      };

      const update = () => {
        setFlags(untrack(() => read(store)));
      };

      if (!isServer) {
        onCleanup(itemSubscription.subscribe(store, key, update));
        itemSubscription.track(store, key);
      }

      // Hydrate with the server's tab order, even when the store is already
      // live.
      if (isHydrating()) {
        onSettled(update);
      }

      const value = read(store);
      return isServer || isHydrating() ? value | tabbableFlag : value;
    },
    { ownedWrite: true },
  );

  return {
    isActiveItem: () => !!(flags() & activeFlag),
    isTabbable: () => !!(flags() & tabbableFlag),
  };
}

type RowPositions = Map<string | undefined, Map<string, number>>;
const rowPositionsByItems = new WeakMap<CompositeStoreItem[], RowPositions>();

function getRowPositions(store: CompositeStore, items: CompositeStoreItem[]) {
  const cached = rowPositionsByItems.get(items);
  if (cached) {
    return cached;
  }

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
  if (!id) {
    return -1;
  }

  const { renderedItems } = store.getState();
  return getRowPositions(store, renderedItems).get(rowId)?.get(id) ?? -1;
}

/**
 * Rows from a different store only apply when both share a composite element.
 */
export function useRowState(
  source: Accessor<CompositeStore | undefined>,
  id: Accessor<string>,
  props: ItemProps,
) {
  const row = useContext(CompositeRowContext);
  if (!row) {
    return {
      rowId: () => props.rowId,
      setSize: () => props["aria-setsize"],
      posInSet: () => props["aria-posinset"],
    };
  }

  const sameStore = () => isSameStore(source(), row.store);
  const element = useStoreState(
    () => (sameStore() ? undefined : source()),
    "compositeElement",
  );
  const rowElement = useStoreState(
    () => (sameStore() ? undefined : row.store),
    "compositeElement",
  );

  const inRow = createMemo(() =>
    sameStore()
      ? row.hasCompositeElement
      : !!element() && element() === rowElement(),
  );

  const rowId = () => props.rowId || (inRow() ? row.id : undefined);
  const index = useStoreState(
    () => {
      if (!inRow()) return;
      if (props["aria-setsize"] == null && row.ariaSetSize) {
        return source();
      }
      if (props["aria-posinset"] == null && row.ariaPosInSet) {
        return source();
      }
      return;
    },
    ["renderedItems", "compositeElement"],
    (state) => {
      const store = source();
      if (!store) return;
      if (!state) return;

      const ready =
        props.shouldRegisterItem === false
          ? state.compositeElement
          : state.renderedItems.length;

      return ready ? getItemIndexInRow(store, id(), rowId()) : undefined;
    },
  );

  return {
    rowId,
    setSize: () =>
      props["aria-setsize"] ?? (index() != null ? row.ariaSetSize : undefined),
    posInSet: () => {
      if (props["aria-posinset"] != null) {
        return props["aria-posinset"];
      }

      const offset = index();
      if (offset != null && row.ariaPosInSet) {
        return row.ariaPosInSet + offset;
      }
      return;
    },
  };
}
