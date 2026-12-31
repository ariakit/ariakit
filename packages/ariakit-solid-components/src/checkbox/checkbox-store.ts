import * as Core from "@ariakit/components/checkbox/checkbox-store";
import { createStore, createStoreProps } from "@ariakit/solid-store";
import { init, subscribe, sync, throwOnConflictingProps } from "@ariakit/store";
import type { BivariantCallback, PickRequired } from "@ariakit/utils";
import { createRenderEffect, isStatic, untrack } from "solid-js";

export type {
  CheckboxStore,
  CheckboxStoreFunctions,
  CheckboxStoreState,
  CheckboxStoreValue,
} from "@ariakit/components/checkbox/checkbox-store";

export interface CheckboxStoreOptions<
  T extends Core.CheckboxStoreValue = Core.CheckboxStoreValue,
> extends Core.CheckboxStoreOptions<T> {
  /** Called when the checkbox value changes. */
  setValue?: BivariantCallback<
    (value: Core.CheckboxStoreState<T>["value"]) => void
  >;
}

export interface CheckboxStoreProps<
  T extends Core.CheckboxStoreValue = Core.CheckboxStoreValue,
>
  extends CheckboxStoreOptions<T>, Core.CheckboxStoreProps<T> {}

/** Creates a store for a single checkbox or a group of selected values. */
export function createCheckboxStore<
  T extends Core.CheckboxStoreValue = Core.CheckboxStoreValue,
>(
  props: PickRequired<CheckboxStoreProps<T>, "value" | "defaultValue">,
): Core.CheckboxStore<T>;
export function createCheckboxStore(
  props?: CheckboxStoreProps,
): Core.CheckboxStore;
export function createCheckboxStore(props: CheckboxStoreProps = {}) {
  if (untrack(() => isStatic(props, "store"))) {
    const store = createStore(Core.createCheckboxStore, props);
    return useCheckboxStoreProps(store, props);
  }

  // The core store permanently links the store passed at construction. Keep
  // this instance stable and replace just the link when the prop changes.
  const store = createStore((initial: CheckboxStoreProps) => {
    throwOnConflictingProps(initial, initial.store);

    return Core.createCheckboxStore({
      value: initial.value ?? initial.store?.getState().value,
      defaultValue: initial.defaultValue,
    });
  }, props);

  createRenderEffect(
    () => props.store,
    (linked) => {
      if (!linked) return;
      const dispose = init(linked);
      const unlink = sync(linked, ["value"], ({ value }) => {
        if (value !== undefined) {
          store.setValue(value);
        }
      });

      const unsubscribe = subscribe(store, ["value"], ({ value }) => {
        linked.setState("value", value);
      });

      return () => {
        unsubscribe();
        unlink();
        dispose();
      };
    },
  );

  return useCheckboxStoreProps(store, props);
}

export function useCheckboxStoreProps<T extends Core.CheckboxStore>(
  store: T,
  props: CheckboxStoreProps,
) {
  createStoreProps(store, props, "value", "setValue");
  return store;
}

export const useCheckboxStore = createCheckboxStore;
