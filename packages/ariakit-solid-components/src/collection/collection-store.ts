import * as Core from "@ariakit/components/collection/collection-store";
import { createStore, createStoreProps } from "@ariakit/solid-store";
import { createStore as createState, init, sync } from "@ariakit/store";
import type { BivariantCallback, PickRequired } from "@ariakit/utils";
import { createRenderEffect, isStatic, untrack } from "solid-js";

export type {
  CollectionStore,
  CollectionStoreFunctions,
  CollectionStoreItem,
  CollectionStoreState,
} from "@ariakit/components/collection/collection-store";

export interface CollectionStoreOptions<
  T extends Core.CollectionStoreItem = Core.CollectionStoreItem,
> extends Core.CollectionStoreOptions<T> {
  /** Called when items are registered, updated or removed. */
  setItems?: BivariantCallback<(items: T[]) => void>;
}

export interface CollectionStoreProps<
  T extends Core.CollectionStoreItem = Core.CollectionStoreItem,
>
  extends CollectionStoreOptions<T>, Core.CollectionStoreProps<T> {}

// Core shares the parent's private item registry at construction. A replaceable
// parent needs a new core collection, but callers retain the same store and
// subscriptions. Move only registrations made through this store.
function createLinkedStore(props: CollectionStoreProps): Core.CollectionStore {
  let current = untrack(() => Core.createCollectionStore(props));
  const state = createStore(createState, current.getState());
  const registrations = new Set<{
    method: "registerItem" | "renderItem";
    item: Core.CollectionStoreItem;
    remove: () => void;
  }>();

  const register = (
    method: "registerItem" | "renderItem",
    item: Core.CollectionStoreItem,
  ) => {
    const entry = { method, item, remove: current[method](item) };
    registrations.add(entry);

    return () => {
      if (registrations.delete(entry)) {
        entry.remove();
      }
    };
  };

  let initial = true;

  createRenderEffect(
    () => props.store,
    (parent) => {
      if (!initial) {
        current = Core.createCollectionStore({ store: parent });
        for (const entry of registrations) {
          entry.remove = current[entry.method](entry.item);
        }
      }

      initial = false;
      const dispose = init(current);
      const stop = sync(current, null, ({ items, renderedItems }) => {
        state.setState("items", items);
        state.setState("renderedItems", renderedItems);
      });

      return () => {
        stop();
        for (const entry of Array.from(registrations).reverse()) {
          entry.remove();
          entry.remove = () => {};
        }
        dispose();
      };
    },
  );

  return {
    ...state,
    setState: (key, value) => current.setState(key, value),
    registerItem: (item) => register("registerItem", item),
    renderItem: (item) => register("renderItem", item),
    item: (id) => current.item(id),
  };
}

/** Creates a collection store and binds its items to the owner's props. */
export function createCollectionStore<T extends Core.CollectionStoreItem>(
  props: PickRequired<CollectionStoreProps<T>, "items" | "defaultItems">,
): Core.CollectionStore<T>;
export function createCollectionStore(
  props?: CollectionStoreProps,
): Core.CollectionStore;
export function createCollectionStore(props: CollectionStoreProps = {}) {
  const store = untrack(() => isStatic(props, "store"))
    ? createStore(Core.createCollectionStore, props)
    : createLinkedStore(props);
  return useCollectionStoreProps(store, props);
}

export function useCollectionStoreProps<T extends Core.CollectionStore>(
  store: T,
  props: CollectionStoreProps,
) {
  createStoreProps(store, props, "items", "setItems");
  return store;
}

export const useCollectionStore = createCollectionStore;
