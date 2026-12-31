import { useStoreState } from "@ariakit/solid-store";
import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { Store } from "@ariakit/store";
import type { JSX } from "@solidjs/web";
import { createMemo, createUniqueId, merge, omit } from "solid-js";
import type {
  CollectionRendererBaseItemProps,
  CollectionRendererItem,
  CollectionRendererItemObject,
  CollectionRendererItemProps,
  CollectionRendererOptions,
} from "../collection/collection-renderer.tsx";
import {
  getCollectionRendererItem,
  getCollectionRendererItemId,
  useCollectionRenderer,
} from "../collection/collection-renderer.tsx";
import type { CollectionStoreItem } from "../collection/collection-store.ts";
import { useCompositeScopedContext } from "./composite-context.tsx";
import type { CompositeStore, CompositeStoreItem } from "./composite-store.ts";

const TagName = "div";
type TagName = typeof TagName;

interface ItemObject extends CollectionRendererItemObject {
  disabled?: boolean;
}

type Item = ItemObject | CollectionRendererItem;

interface BaseItemProps extends CollectionRendererBaseItemProps {
  "aria-setsize": number;
  "aria-posinset": number;
}

type ItemProps<
  T extends Item,
  P extends BaseItemProps = BaseItemProps,
> = CollectionRendererItemProps<T, P>;

function getItemObject(item: Item): ItemObject {
  if (!item || typeof item !== "object") {
    return { value: item };
  }
  return item;
}

function countItems(items: readonly Item[]): number[] {
  return items.reduce<number[]>((count, item, index) => {
    const prevCount = count[index - 1] ?? 0;
    const object = getItemObject(item);
    if (!object.items) {
      count[index] = prevCount + 1;
      return count;
    }

    const itemsCount = countItems(object.items)[object.items.length - 1] ?? 0;
    count[index] = prevCount + itemsCount;
    return count;
  }, []);
}

function findFirst(items: readonly Item[], offset = 1): number {
  for (
    let index = offset > 0 ? 0 : items.length - 1;
    index >= 0 && index < items.length;
    index += offset
  ) {
    const item = items[index];
    const object = getItemObject(item);
    if (object.items && findFirst(object.items, offset) !== -1) {
      return index;
    }
    if (!object.disabled) {
      return index;
    }
  }

  return -1;
}

function findLast(items: readonly Item[]) {
  return findFirst(items, -1);
}

function findExactById(
  items: readonly Item[],
  id: string,
  baseId: string,
): number {
  return items.findIndex((item, index) => {
    const itemId = getCollectionRendererItemId(item, index, baseId);
    if (itemId === id) return true;

    const object = getItemObject(item);
    if (object.items?.length) {
      return findExactById(object.items, id, itemId) !== -1;
    }
    return false;
  });
}

interface FindPrefixByIdResult {
  index: number;
  length: number;
}

function findPrefixById(
  items: readonly Item[],
  id: string,
  baseId: string,
): FindPrefixByIdResult {
  const result = { index: -1, length: -1 };

  items.forEach((item, index) => {
    const itemId = getCollectionRendererItemId(item, index, baseId);
    let length = id.startsWith(`${itemId}/`) ? itemId.length : -1;
    const object = getItemObject(item);
    if (object.items?.length) {
      const nestedResult = findPrefixById(object.items, id, itemId);
      length = Math.max(length, nestedResult.length);
    }
    if (length > result.length) {
      result.index = index;
      result.length = length;
    }
  });

  return result;
}

function findById(items: readonly Item[], id: string, baseId: string): number {
  const exactIndex = findExactById(items, id, baseId);
  if (exactIndex !== -1) {
    return exactIndex;
  }
  return findPrefixById(items, id, baseId).index;
}

/** Keep the first, last and active items available for keyboard navigation. */
export function useCompositeRenderer<T extends Item = any>(
  props: CompositeRendererProps<T>,
): Props<TagName> {
  const context = useCompositeScopedContext();
  const store = () => props.store ?? (context as typeof props.store);
  const orientation = useStoreState(store, "orientation");
  const activeId = useStoreState(store, "activeId");

  // Select and combobox stores also expose their popup's mounted state.
  type ItemsStore = Store<{ items: CompositeStoreItem[]; mounted?: boolean }>;
  const items = useStoreState(
    store as () => ItemsStore | undefined,
    ["mounted", "items"],
    (state) => {
      if (state && "mounted" in state && !state.mounted) return 0;
      return props.items ?? (state?.items as T[] | undefined);
    },
  );

  const defaultId = createUniqueId();
  const id = () => props.id || defaultId;

  // A numeric list has no groups. Its positions need no per-item storage.
  const counts = createMemo(() => {
    const list = items();
    return typeof list === "number" ? list : countItems(list ?? []);
  });

  const setSize = createMemo(() => {
    const size = props["aria-setsize"];
    if (size != null && size !== false) {
      return Number(size);
    }

    const all = counts();
    return typeof all === "number" ? all : (all[all.length - 1] ?? 0);
  });

  const edges = createMemo(() => {
    const list = items();
    if (!list) return [];

    if (typeof list === "number") {
      return [0, list - 1];
    }
    return [findFirst(list), findLast(list)];
  });

  const persistentIndices = createMemo(() => {
    const list = items();
    const active = activeId();
    const index =
      list && typeof list !== "number" && active != null
        ? findById(list, active, id())
        : -1;
    const [first = -1, last = -1] = edges();
    const indices = [first, index, last].filter((i) => i >= 0);

    return props.persistentIndices
      ? [...props.persistentIndices, ...indices]
      : indices;
  });

  // Preserve the collection's live item getters when a keyed row moves.
  const children = createMemo(() => {
    const render = props.children;
    if (!render) return;

    return (item: CollectionRendererItemProps<T>) =>
      render(
        merge(item, {
          get "aria-setsize"() {
            return setSize();
          },
          get "aria-posinset"() {
            const position = props["aria-posinset"];
            const start =
              position == null || position === false ? 1 : Number(position);
            const all = counts();

            return (
              start +
              (typeof all === "number"
                ? item.index
                : (all[item.index - 1] ?? 0))
            );
          },
        }) as ItemProps<T>,
      );
  });

  return useCollectionRenderer<T>(
    merge(omit(props, "aria-setsize", "aria-posinset", "children"), {
      get id() {
        return id();
      },
      get store() {
        return store();
      },
      get items() {
        return items();
      },
      get orientation() {
        const axis = orientation();
        return props.orientation ?? (axis === "both" ? "vertical" : axis);
      },
      get persistentIndices() {
        return persistentIndices();
      },
      get unstable_anchorId() {
        return props.unstable_anchorId ?? activeId();
      },
      get children() {
        return children();
      },
    }),
  );
}

export {
  getCollectionRendererItem as getCompositeRendererItem,
  getCollectionRendererItemId as getCompositeRendererItemId,
};

export type CompositeRendererItemObject = ItemObject;
export type CompositeRendererItem = Item;
export type CompositeRendererBaseItemProps = BaseItemProps;
export type CompositeRendererItemProps<
  T extends Item,
  P extends BaseItemProps = BaseItemProps,
> = ItemProps<T, P>;

/** Renders a virtualized composite with accessible item positions. */
export function CompositeRenderer<T extends Item = any>(
  props: CompositeRendererProps<T>,
) {
  return createInstance(TagName, useCompositeRenderer(props));
}

export interface CompositeRendererOptions<T extends Item = any> extends Omit<
  CollectionRendererOptions<T>,
  "store" | "children"
> {
  /**
   * Object returned by the
   * [`useCompositeStore`](https://ariakit.com/reference/use-composite-store)
   * hook. If not provided, the closest
   * [Composite](https://ariakit.com/components/composite) component's context
   * will be used.
   *
   * The store
   * [`items`](https://ariakit.com/reference/use-composite-store#items) state
   * will be used to render the items if the
   * [`items`](https://ariakit.com/reference/composite-items#items) prop is not
   * provided.
   */
  store?: CompositeStore<
    T extends CollectionStoreItem ? T : CompositeStoreItem
  >;
  /**
   * The `children` should be a function that receives item props and returns a
   * Solid element. The item props should be spread onto the element that
   * renders the item.
   */
  children?: (item: ItemProps<T>) => JSX.Element;
}

export type CompositeRendererProps<T extends Item = any> = Props<
  TagName,
  CompositeRendererOptions<T>
>;
