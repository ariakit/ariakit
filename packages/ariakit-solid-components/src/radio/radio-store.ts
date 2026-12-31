import * as Core from "@ariakit/components/radio/radio-store";
import { createStore, createStoreProps } from "@ariakit/solid-store";
import type { CompositeStoreOptions } from "../composite/composite-store.ts";
import {
  useCompositeStoreOptions,
  useCompositeStoreProps,
} from "../composite/composite-store.ts";

export type {
  RadioStore,
  RadioStoreFunctions,
  RadioStoreState,
} from "@ariakit/components/radio/radio-store";

export function useRadioStoreProps<T extends Core.RadioStore>(
  store: T,
  props: RadioStoreProps,
) {
  useCompositeStoreProps(store, props);
  createStoreProps(store, props, "value", "setValue");
  return store;
}

/** Creates a radio store and binds its controlled props to the Solid owner. */
export function createRadioStore(props: RadioStoreProps = {}) {
  const options = useCompositeStoreOptions(props);
  const store = createStore(Core.createRadioStore, options);
  return useRadioStoreProps(store, props);
}

export const useRadioStore = createRadioStore;

export interface RadioStoreOptions
  extends Core.RadioStoreOptions, CompositeStoreOptions {
  /** Called when the selected radio changes. */
  setValue?: (value: Core.RadioStoreState["value"]) => void;
}

export interface RadioStoreProps
  extends RadioStoreOptions, Core.RadioStoreProps {}
