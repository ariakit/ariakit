import * as Core from "@ariakit/components/tag/tag-store";
import { createStore, createStoreProps } from "@ariakit/solid-store";
import type { CompositeStoreOptions } from "../composite/composite-store.ts";
import {
  useCompositeStoreOptions,
  useCompositeStoreProps,
} from "../composite/composite-store.ts";

export type {
  TagStore,
  TagStoreFunctions,
  TagStoreItem,
  TagStoreState,
} from "@ariakit/components/tag/tag-store";

export function useTagStoreProps<T extends Core.TagStore>(
  store: T,
  props: TagStoreProps,
) {
  useCompositeStoreProps(store, props);
  createStoreProps(store, props, "value", "setValue");
  createStoreProps(store, props, "values", "setValues");
  return store;
}

/** Creates a tag store and binds its controlled props to the Solid owner. */
export function createTagStore(props: TagStoreProps = {}) {
  const options = useCompositeStoreOptions(props);
  const store = createStore(Core.createTagStore, options);
  return useTagStoreProps(store, props);
}

export const useTagStore = createTagStore;

export interface TagStoreOptions
  extends Core.TagStoreOptions, CompositeStoreOptions<Core.TagStoreItem> {
  /** Called when the input draft changes. */
  setValue?: (value: Core.TagStoreState["value"]) => void;
  /** Called when the selected tags change. */
  setValues?: (values: Core.TagStoreState["values"]) => void;
}

export interface TagStoreProps extends TagStoreOptions, Core.TagStoreProps {}
