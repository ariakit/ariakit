import * as Core from "@ariakit/components/combobox/combobox-store";
import { createStore, createStoreProps } from "@ariakit/solid-store";
import type { BivariantCallback, PickRequired } from "@ariakit/utils";
import { createRenderEffect, merge } from "solid-js";
import {
  useCompositeStoreOptions,
  useCompositeStoreProps,
} from "../composite/composite-store.ts";
import type { CompositeStoreOptions } from "../composite/composite-store.ts";
import { usePopoverStoreProps } from "../popover/popover-store.ts";
import type { PopoverStoreOptions } from "../popover/popover-store.ts";
import { useTagContext } from "../tag/tag-context.tsx";

export type {
  ComboboxStore,
  ComboboxStoreFunctions,
  ComboboxStoreItem,
  ComboboxStoreSelectedValue,
  ComboboxStoreState,
} from "@ariakit/components/combobox/combobox-store";

export function useComboboxStoreOptions<T extends Core.ComboboxStoreOptions>(
  props: T,
) {
  const tag = useTagContext();

  return useCompositeStoreOptions(
    merge(props, {
      get tag() {
        return props.tag === undefined ? tag : props.tag;
      },
    }),
  );
}

export function useComboboxStoreProps<T extends Core.ComboboxStore>(
  store: T,
  props: ComboboxStoreProps,
) {
  createStoreProps(
    store,
    {
      get inputValue() {
        return props.inputValue ?? props.value;
      },
      get setInputValue() {
        return props.setInputValue ?? props.setValue;
      },
    },
    "inputValue",
    "setInputValue",
  );
  createStoreProps(store, props, "selectedValue", "setSelectedValue");
  createStoreProps(store, props, "selectOnMove");
  createStoreProps(store, props, "resetValueOnHide");
  createStoreProps(store, props, "resetValueOnSelect");
  usePopoverStoreProps(store, props);

  // A controlled ID can reach the store before Solid patches the matching DOM
  // attribute. Core can recognize a rename once registration catches up.
  createRenderEffect(
    () => props.activeId,
    (id) => {
      const { activeId, activeValue, moves } = store.getState();
      if (id == null) return;
      if (id === activeId) return;
      if (activeValue == null) return;

      const node = store.item(activeId)?.element;
      if (!node) return;

      let disposed = false;

      queueMicrotask(() => {
        if (disposed) return;
        if (node.id !== id) return;

        const current = store.getState();
        if (current.activeId !== id) return;
        if (current.moves !== moves) return;

        const item = store.item(id);
        if (item?.element !== node) return;
        if (item.value !== activeValue) return;
        store.setState("activeValue", activeValue);
      });

      return () => {
        disposed = true;
      };
    },
  );

  return useCompositeStoreProps(store, props);
}

/**
 * Creates a combobox store and binds its controlled props to the Solid owner.
 */
export function createComboboxStore<
  T extends Core.ComboboxStoreSelectedValue = Core.ComboboxStoreSelectedValue,
>(
  props: PickRequired<
    ComboboxStoreProps<T>,
    "selectedValue" | "defaultSelectedValue"
  >,
): Core.ComboboxStore<T>;
export function createComboboxStore(
  props?: ComboboxStoreProps,
): Core.ComboboxStore;
export function createComboboxStore(props: ComboboxStoreProps = {}) {
  const options = useComboboxStoreOptions(props);
  const store = createStore(Core.createComboboxStore, options);
  return useComboboxStoreProps(store, props);
}

export const useComboboxStore = createComboboxStore;

export interface ComboboxStoreOptions<
  T extends Core.ComboboxStoreSelectedValue = Core.ComboboxStoreSelectedValue,
>
  extends
    Core.ComboboxStoreOptions<T>,
    CompositeStoreOptions<Core.ComboboxStoreItem>,
    PopoverStoreOptions {
  /** Called when the input text changes. */
  setInputValue?: (value: string) => void;
  /** @deprecated Use setInputValue instead. */
  setValue?: (value: string) => void;
  /** Called when an item is selected or deselected. */
  setSelectedValue?: BivariantCallback<
    (value: Core.ComboboxStoreState<T>["selectedValue"]) => void
  >;
}

export interface ComboboxStoreProps<
  T extends Core.ComboboxStoreSelectedValue = Core.ComboboxStoreSelectedValue,
>
  extends ComboboxStoreOptions<T>, Core.ComboboxStoreProps<T> {}
