import * as Core from "@ariakit/components/composite/composite-store";
import { useStore, useStoreProps } from "@ariakit/react-store";
import type { Store } from "@ariakit/react-store";
import {
  useForceUpdate,
  useId,
  useSafeLayoutEffect,
} from "@ariakit/react-utils";
import type { PickRequired } from "@ariakit/utils";
import type {
  CollectionStoreFunctions,
  CollectionStoreOptions,
  CollectionStoreState,
} from "../collection/collection-store.ts";
import { useCollectionStoreProps } from "../collection/collection-store.ts";
import { getMoveRequest } from "./__move-request.ts";

interface IdStore {
  getState(): { id?: string | null };
}

interface CompositeStoreIdOptions extends Core.CompositeStoreOptions {
  store?: IdStore;
}

/**
 * Supplies a React-generated store ID when neither the props nor the stores
 * that the core store synchronizes with provide one. Otherwise, the core store
 * falls back to a random ID during render, which breaks prerendering and
 * hydration.
 * @param syncStores The stores, besides `props.store`, whose state the core
 *   store merges.
 */
export function useCompositeStoreOptions<T extends CompositeStoreIdOptions>(
  props: T,
  ...syncStores: Array<IdStore | null | undefined>
) {
  const id = useId();
  if (props.id !== undefined) {
    return props;
  }
  // A synchronized ID takes precedence over a generated one in the core store.
  const stores = [props.store, ...syncStores];
  if (stores.some((store) => store?.getState().id != null)) {
    return props;
  }
  return { ...props, id };
}

export function useCompositeStoreProps<T extends Core.CompositeStore>(
  store: T,
  update: () => void,
  props: CompositeStoreProps,
) {
  useCollectionStoreProps(store, update, props);
  const { itemStores } = getMoveRequest(store, props.store);
  // The request needs the items to follow its target to a new ID, also while
  // the `composite` prop is disabled.
  // https://github.com/ariakit/ariakit/pull/9061#discussion_r5044181056
  useSafeLayoutEffect(() => {
    itemStores.add(store);
    return () => {
      itemStores.delete(store);
    };
  }, [itemStores, store]);
  const [, forceUpdate] = useForceUpdate();
  useStoreProps(store, props, "activeId", "setActiveId", (state) => {
    // When the active item gets a new ID, the prop has the previous one until
    // the app updates it. A reset would make the item inactive for a moment,
    // and it would lose its completion, scroll, or focus state.
    if (!Core.isSameItem(store, props.activeId, state.activeId)) return true;
    // The next render resets the state if the app keeps the previous ID, but
    // the app may not render again by itself then.
    // https://github.com/ariakit/ariakit/pull/9061#discussion_r5044252015
    forceUpdate();
    return false;
  });
  const focusOrderProps = {
    compositeElementInFocusOrder:
      props.compositeElementInFocusOrder ?? props.includesBaseElement,
  };
  useStoreProps(store, focusOrderProps, "compositeElementInFocusOrder");
  useStoreProps(store, props, "virtualFocus");
  useStoreProps(store, props, "orientation");
  useStoreProps(store, props, "rtl");
  useStoreProps(store, props, "focusLoop");
  useStoreProps(store, props, "focusWrap");
  useStoreProps(store, props, "focusShift");
  return store;
}

/**
 * Creates a composite store to control the state of
 * [Composite](https://ariakit.com/components/composite) components.
 * @see https://ariakit.com/components/composite
 * @example
 * ```jsx
 * const composite = useCompositeStore();
 *
 * <Composite store={composite}>
 *   <CompositeItem>Item</CompositeItem>
 *   <CompositeItem>Item</CompositeItem>
 *   <CompositeItem>Item</CompositeItem>
 * </Composite>
 * ```
 */

export function useCompositeStore<
  T extends CompositeStoreItem = CompositeStoreItem,
>(
  props: PickRequired<CompositeStoreProps<T>, "items" | "defaultItems">,
): CompositeStore<T>;

export function useCompositeStore(props?: CompositeStoreProps): CompositeStore;

export function useCompositeStore(
  props: CompositeStoreProps = {},
): CompositeStore {
  props = useCompositeStoreOptions(props);
  const [store, update] = useStore(Core.createCompositeStore, props);
  return useCompositeStoreProps(store, update, props);
}

export interface CompositeStoreItem extends Core.CompositeStoreItem {}

export interface CompositeStoreState<
  T extends CompositeStoreItem = CompositeStoreItem,
>
  extends Core.CompositeStoreState<T>, CollectionStoreState<T> {}

export interface CompositeStoreFunctions<
  T extends CompositeStoreItem = CompositeStoreItem,
>
  extends Core.CompositeStoreFunctions<T>, CollectionStoreFunctions<T> {}

export interface CompositeStoreOptions<
  T extends CompositeStoreItem = CompositeStoreItem,
>
  extends Core.CompositeStoreOptions<T>, CollectionStoreOptions<T> {
  /**
   * A callback that gets called when the
   * [`activeId`](https://ariakit.com/reference/composite-provider#activeid)
   * state changes.
   */
  setActiveId?: (activeId: CompositeStoreState<T>["activeId"]) => void;
}

export interface CompositeStoreProps<
  T extends CompositeStoreItem = CompositeStoreItem,
>
  extends CompositeStoreOptions<T>, Core.CompositeStoreProps<T> {}

export interface CompositeStore<
  T extends CompositeStoreItem = CompositeStoreItem,
>
  extends CompositeStoreFunctions<T>, Store<Core.CompositeStore<T>> {}
