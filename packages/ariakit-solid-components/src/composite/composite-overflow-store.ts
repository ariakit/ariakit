import * as Core from "@ariakit/components/composite/composite-overflow-store";
import { createStore } from "@ariakit/solid-store";
import type { PopoverStoreOptions } from "../popover/popover-store.ts";
import { usePopoverStoreProps } from "../popover/popover-store.ts";

export type {
  CompositeOverflowStore,
  CompositeOverflowStoreFunctions,
  CompositeOverflowStoreState,
} from "@ariakit/components/composite/composite-overflow-store";

export function useCompositeOverflowStoreProps<
  T extends Core.CompositeOverflowStore,
>(store: T, props: CompositeOverflowStoreProps) {
  return usePopoverStoreProps(store, props);
}

/** Creates a popover store for overflow items. */
export function createCompositeOverflowStore(
  props: CompositeOverflowStoreProps = {},
) {
  const store = createStore(Core.createCompositeOverflowStore, props);
  return useCompositeOverflowStoreProps(store, props);
}

export const useCompositeOverflowStore = createCompositeOverflowStore;

export interface CompositeOverflowStoreOptions
  extends Core.CompositeOverflowStoreOptions, PopoverStoreOptions {}

export interface CompositeOverflowStoreProps
  extends CompositeOverflowStoreOptions, Core.CompositeOverflowStoreProps {}
