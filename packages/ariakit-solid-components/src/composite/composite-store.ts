import * as Core from "@ariakit/components/composite/composite-store";
import { createStore, createStoreProps } from "@ariakit/solid-store";
import type { PickRequired } from "@ariakit/utils";
import { createUniqueId, merge, untrack } from "solid-js";
import type { CollectionStoreOptions } from "../collection/collection-store.ts";
import { useCollectionStoreProps } from "../collection/collection-store.ts";
import { getMoveRequest } from "./__move-request.ts";

export type {
  CompositeStore,
  CompositeStoreItem,
  CompositeStoreState,
  CompositeStoreFunctions,
} from "@ariakit/components/composite/composite-store";

interface IdStore {
  getState(): { id?: string | null };
}

/** Use a hydration-safe ID unless a synchronized store already supplies one. */
export function useCompositeStoreOptions<
  T extends Core.CompositeStoreOptions & { store?: IdStore },
>(props: T, ...syncStores: Array<IdStore | null | undefined>) {
  const id = createUniqueId();

  return untrack(() => {
    if (props.id !== undefined) {
      return props;
    }

    const stores = [props.store, ...syncStores];
    if (stores.some((store) => store?.getState().id != null)) {
      return props;
    }
    return merge(props, { id });
  });
}

export function useCompositeStoreProps<T extends Core.CompositeStore>(
  store: T,
  props: CompositeStoreProps,
) {
  useCollectionStoreProps(store, props);
  untrack(() => getMoveRequest(store, props.store));
  createStoreProps(store, props, "activeId", "setActiveId");

  const focusOrderProps = {
    get compositeElementInFocusOrder() {
      return props.compositeElementInFocusOrder ?? props.includesBaseElement;
    },
  };
  createStoreProps(store, focusOrderProps, "compositeElementInFocusOrder");
  createStoreProps(store, props, "virtualFocus");
  createStoreProps(store, props, "orientation");
  createStoreProps(store, props, "rtl");
  createStoreProps(store, props, "focusLoop");
  createStoreProps(store, props, "focusWrap");
  createStoreProps(store, props, "focusShift");

  return store;
}

/**
 * Creates a composite store and binds its controlled props to the Solid owner.
 */
export function createCompositeStore<
  T extends Core.CompositeStoreItem = Core.CompositeStoreItem,
>(
  props: PickRequired<CompositeStoreProps<T>, "items" | "defaultItems">,
): Core.CompositeStore<T>;
export function createCompositeStore(
  props?: CompositeStoreProps,
): Core.CompositeStore;
export function createCompositeStore(props: CompositeStoreProps = {}) {
  const options = useCompositeStoreOptions(props);
  const store = createStore(Core.createCompositeStore, options);
  return useCompositeStoreProps(store, props);
}

export const useCompositeStore = createCompositeStore;

export interface CompositeStoreOptions<
  T extends Core.CompositeStoreItem = Core.CompositeStoreItem,
>
  extends Core.CompositeStoreOptions<T>, CollectionStoreOptions<T> {
  /** Called when the active item changes. */
  setActiveId?: (activeId: Core.CompositeStoreState<T>["activeId"]) => void;
}

export interface CompositeStoreProps<
  T extends Core.CompositeStoreItem = Core.CompositeStoreItem,
>
  extends CompositeStoreOptions<T>, Core.CompositeStoreProps<T> {}
