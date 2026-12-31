import { useStoreState } from "@ariakit/solid-store";
import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import { toArray } from "@ariakit/utils";
import { createMemo, merge, omit } from "solid-js";
import type {
  CompositeRendererBaseItemProps,
  CompositeRendererItem,
  CompositeRendererItemObject,
  CompositeRendererItemProps,
  CompositeRendererOptions,
} from "../composite/composite-renderer.tsx";
import {
  getCompositeRendererItem,
  getCompositeRendererItemId,
  useCompositeRenderer,
} from "../composite/composite-renderer.tsx";
import { useSelectContext } from "./select-context.tsx";
import type { SelectStore, SelectStoreValue } from "./select-store.ts";

const TagName = "div";
type TagName = typeof TagName;

interface ItemObject extends CompositeRendererItemObject {
  value?: string;
}

type Item = ItemObject | CompositeRendererItem;

type BaseItemProps = CompositeRendererBaseItemProps;

type ItemProps<
  T extends Item,
  P extends BaseItemProps = BaseItemProps,
> = CompositeRendererItemProps<T, P>;

function getItemObject(item: Item): ItemObject {
  if (!item || typeof item !== "object") {
    return { value: `${item}` };
  }
  return item;
}

function findIndicesByValue(
  items: readonly Item[],
  value: SelectStoreValue,
): number[] {
  const values = toArray(value);
  const indices: number[] = [];

  for (const [index, item] of items.entries()) {
    if (indices.length === values.length) break;

    const object = getItemObject(item);

    if (object.value != null && values.includes(object.value)) {
      indices.push(index);
    } else if (object.items?.length) {
      const childIndices = findIndicesByValue(object.items, value);
      if (childIndices.length) {
        indices.push(index);
      }
    }
  }

  return indices;
}

/** Persist the selected items and their ancestor rows during virtualization. */
export function useSelectRenderer<T extends Item = any>(
  props: SelectRendererProps<T>,
): Props<TagName> {
  const context = useSelectContext();
  const store = () => props.store ?? context;
  const items = useStoreState(store, ["mounted", "items"], (state) => {
    if (state && !state.mounted) return 0;
    return props.items ?? (state?.items as T[] | undefined);
  });

  const value = useStoreState(
    store,
    ["value"],
    (state) => props.value ?? state?.value,
  );

  const persistentIndices = createMemo(() => {
    const list = items();
    const selected = value();
    const indices =
      list && typeof list !== "number" && selected != null
        ? findIndicesByValue(list, selected)
        : [];

    return props.persistentIndices
      ? [...props.persistentIndices, ...indices]
      : indices;
  });

  return useCompositeRenderer<T>(
    merge(omit(props, "value", "store"), {
      get store() {
        return store() as CompositeRendererOptions<T>["store"];
      },
      get items() {
        return items();
      },
      get persistentIndices() {
        return persistentIndices();
      },
    }),
  );
}

/** Renders a virtualized list of select items. */
export function SelectRenderer<T extends Item = any>(
  props: SelectRendererProps<T>,
) {
  return createInstance(TagName, useSelectRenderer(props));
}

export {
  getCompositeRendererItem as getSelectRendererItem,
  getCompositeRendererItemId as getSelectRendererItemId,
};

export type SelectRendererItemObject = ItemObject;
export type SelectRendererItem = Item;
export type SelectRendererBaseItemProps = BaseItemProps;
export type SelectRendererItemProps<
  T extends Item,
  P extends BaseItemProps = BaseItemProps,
> = ItemProps<T, P>;

export interface SelectRendererOptions<T extends Item = any> extends Omit<
  CompositeRendererOptions<T>,
  "store"
> {
  store?: SelectStore;
  /** Overrides the selection used to keep items mounted. */
  value?: SelectStoreValue;
}

export type SelectRendererProps<T extends Item = any> = Props<
  TagName,
  SelectRendererOptions<T>
>;
