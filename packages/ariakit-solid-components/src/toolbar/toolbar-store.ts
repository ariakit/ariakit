import * as Core from "@ariakit/components/toolbar/toolbar-store";
import { createStore } from "@ariakit/solid-store";
import type { CompositeStoreOptions } from "../composite/composite-store.ts";
import {
  useCompositeStoreOptions,
  useCompositeStoreProps,
} from "../composite/composite-store.ts";

export type {
  ToolbarStore,
  ToolbarStoreFunctions,
  ToolbarStoreState,
} from "@ariakit/components/toolbar/toolbar-store";

export function useToolbarStoreProps<T extends Core.ToolbarStore>(
  store: T,
  props: ToolbarStoreProps,
) {
  return useCompositeStoreProps(store, props);
}

/**
 * Creates a toolbar store and binds its controlled props to the Solid owner.
 */
export function createToolbarStore(props: ToolbarStoreProps = {}) {
  const options = useCompositeStoreOptions(props);
  const store = createStore(Core.createToolbarStore, options);
  return useToolbarStoreProps(store, props);
}

export const useToolbarStore = createToolbarStore;

export interface ToolbarStoreOptions
  extends Core.ToolbarStoreOptions, CompositeStoreOptions {}

export interface ToolbarStoreProps
  extends ToolbarStoreOptions, Core.ToolbarStoreProps {}
