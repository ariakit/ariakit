import * as Core from "@ariakit/components/select/select-store";
import { createStore, createStoreProps } from "@ariakit/solid-store";
import type { BivariantCallback, PickRequired } from "@ariakit/utils";
import { merge, untrack } from "solid-js";
import { useComboboxProviderContext } from "../combobox/combobox-context.tsx";
import type { CompositeStoreOptions } from "../composite/composite-store.ts";
import {
  useCompositeStoreOptions,
  useCompositeStoreProps,
} from "../composite/composite-store.ts";
import type { PopoverStoreOptions } from "../popover/popover-store.ts";
import { usePopoverStoreProps } from "../popover/popover-store.ts";

export type {
  SelectStore,
  SelectStoreFunctions,
  SelectStoreItem,
  SelectStoreState,
  SelectStoreValue,
} from "@ariakit/components/select/select-store";

export function useSelectStoreOptions<T extends Core.SelectStoreOptions>(
  props: T,
) {
  const context = useComboboxProviderContext();
  const options = merge(props, {
    get combobox() {
      return props.combobox === undefined ? context : props.combobox;
    },
  });

  return useCompositeStoreOptions(
    options,
    untrack(() => options.combobox),
  );
}

export function useSelectStoreProps<T extends Core.SelectStore>(
  store: T,
  props: SelectStoreProps,
) {
  createStoreProps(store, props, "value", "setValue");
  createStoreProps(store, props, "setValueOnMove");
  useCompositeStoreProps(store, props);
  return usePopoverStoreProps(store, props);
}

/** Creates a select store and binds its controlled props to the Solid owner. */
export function createSelectStore<
  T extends Core.SelectStoreValue = Core.SelectStoreValue,
>(
  props: PickRequired<SelectStoreProps<T>, "value" | "defaultValue">,
): Core.SelectStore<T>;
export function createSelectStore(props?: SelectStoreProps): Core.SelectStore;
export function createSelectStore(props: SelectStoreProps = {}) {
  const options = useSelectStoreOptions(props);
  const store = createStore(Core.createSelectStore, options);
  return useSelectStoreProps(store, props);
}

export const useSelectStore = createSelectStore;

export interface SelectStoreOptions<
  T extends Core.SelectStoreValue = Core.SelectStoreValue,
>
  extends
    Core.SelectStoreOptions<T>,
    CompositeStoreOptions<Core.SelectStoreItem>,
    PopoverStoreOptions {
  /** Called when the selected value changes. */
  setValue?: BivariantCallback<
    (value: Core.SelectStoreState<T>["value"]) => void
  >;
}

export interface SelectStoreProps<
  T extends Core.SelectStoreValue = Core.SelectStoreValue,
>
  extends SelectStoreOptions<T>, Core.SelectStoreProps<T> {}
