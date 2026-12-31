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
import { useComboboxContext } from "./combobox-context.tsx";
import type {
  ComboboxStore,
  ComboboxStoreSelectedValue,
} from "./combobox-store.ts";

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

function findIndicesByValues(
  items: readonly Item[],
  remainingValues: Set<string>,
): number[] {
  const indices: number[] = [];

  for (const [index, item] of items.entries()) {
    if (!remainingValues.size) break;

    const object = getItemObject(item);
    let match = false;

    if (object.value != null && remainingValues.delete(object.value)) {
      match = true;
    }
    if (object.items?.length && remainingValues.size) {
      const childIndices = findIndicesByValues(object.items, remainingValues);
      if (childIndices.length) {
        match = true;
      }
    }
    if (match) {
      indices.push(index);
    }
  }

  return indices;
}

function findIndicesByValue(
  items: readonly Item[],
  selectedValue: ComboboxStoreSelectedValue,
): number[] {
  const remainingValues = new Set(toArray(selectedValue));
  return findIndicesByValues(items, remainingValues);
}

export function useComboboxRenderer<T extends Item = any>(
  props: ComboboxRendererProps<T>,
): Props<TagName> {
  const context = useComboboxContext();
  const store = () => props.store ?? context;
  const items = useStoreState(store, ["mounted", "items"], (state) => {
    if (state && !state.mounted) return 0;
    return props.items ?? (state?.items as T[] | undefined);
  });
  const selected = useStoreState(store, "selectedValue");

  const indices = createMemo(() => {
    const list = items();
    const value = props.selectedValue ?? selected();
    if (!list || typeof list === "number" || value == null) {
      return props.persistentIndices;
    }

    const matches = findIndicesByValue(list, value);

    return props.persistentIndices
      ? [...props.persistentIndices, ...matches]
      : matches;
  });

  return useCompositeRenderer<T>(
    merge(omit(props, "store", "selectedValue"), {
      get store() {
        return store() as CompositeRendererOptions<T>["store"];
      },
      get items() {
        return items();
      },
      get persistentIndices() {
        return indices();
      },
    }),
  );
}

/** Keeps selected options rendered while virtualizing the list. */
export function ComboboxRenderer<T extends Item = any>(
  props: ComboboxRendererProps<T>,
) {
  return createInstance(TagName, useComboboxRenderer(props));
}

export {
  getCompositeRendererItem as getComboboxRendererItem,
  getCompositeRendererItemId as getComboboxRendererItemId,
};

export type ComboboxRendererItemObject = ItemObject;
export type ComboboxRendererItem = Item;
export type ComboboxRendererBaseItemProps = BaseItemProps;
export type ComboboxRendererItemProps<
  T extends Item,
  P extends BaseItemProps = BaseItemProps,
> = ItemProps<T, P>;

export interface ComboboxRendererOptions<T extends Item = any> extends Omit<
  CompositeRendererOptions<T>,
  "store"
> {
  /**
   * Object returned by the
   * [`useComboboxStore`](https://ariakit.com/reference/use-combobox-store)
   * hook.
   */
  store?: ComboboxStore;
  /**
   * The current selected value of the combobox. This will ensure the item with
   * the given value is rendered even if it's not in the viewport, so it can be
   * automatically focused when the combobox popover is opened. If not provided,
   * the selected value will be read from the store.
   */
  selectedValue?: ComboboxStoreSelectedValue;
}

export type ComboboxRendererProps<T extends Item = any> = Props<
  TagName,
  ComboboxRendererOptions<T>
>;
