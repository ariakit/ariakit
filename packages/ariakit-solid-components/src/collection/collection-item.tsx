import { createInstance, createMergedRef } from "@ariakit/solid-utils";
import type { Options, Props, WrapInstance } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import {
  createEffect,
  createSignal,
  createUniqueId,
  merge,
  omit,
} from "solid-js";
import { useCollectionContext } from "./collection-context.tsx";
import type {
  CollectionStore,
  CollectionStoreItem,
} from "./collection-store.ts";

const TagName = "div";
type TagName = typeof TagName;

/** Registers the rendered element in the nearest collection. */
export function useCollectionItem<T extends ValidComponent = TagName>(
  props?: CollectionItemProps<T>,
): Props<T>;
export function useCollectionItem(
  props: CollectionItemProps & { element?: HTMLElement | null } = {},
) {
  const context = useCollectionContext();
  const defaultId = createUniqueId();
  const [element, setElement] = createSignal<HTMLDivElement>();
  const ref = createMergedRef(props, setElement);

  // Tie registration to the rendered scope. The hook can outlive the Role
  // spreading its props. Register after rendering so outer items compose last.
  const wrapInstance: WrapInstance = (render) => {
    const content = props.wrapInstance ? props.wrapInstance(render) : render();

    createEffect(
      () => {
        const store = props.store ?? context;
        const node = element() ?? props.element;
        const id = props.id || defaultId;
        if (!store) return;
        if (!node) return;
        if (!id) return;
        if (props.shouldRegisterItem === false) return;

        const item = { id, element: node };
        return { store, item: props.getItem ? props.getItem(item) : item };
      },
      (registration) => {
        if (!registration) return;
        return registration.store.renderItem(registration.item);
      },
    );

    return content;
  };

  return merge(
    omit(props, "store", "shouldRegisterItem", "getItem", "element"),
    {
      get ref() {
        return ref();
      },
      wrapInstance,
    },
  );
}

/** Renders an item and keeps its collection registration up to date. */
export function CollectionItem<T extends ValidComponent = TagName>(
  props: CollectionItemProps<T>,
) {
  return createInstance(
    TagName,
    useCollectionItem(props as CollectionItemProps),
  );
}

export interface CollectionItemOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {
  /** Defaults to the closest collection or collection provider. */
  store?: CollectionStore;
  /** Whether to register this item. Defaults to true. */
  shouldRegisterItem?: boolean;
  /** Adds item data and tracks reactive values used by the registration. */
  getItem?: (item: CollectionStoreItem) => CollectionStoreItem;
}

export type CollectionItemProps<T extends ValidComponent = TagName> = Props<
  T,
  CollectionItemOptions<T>
>;
