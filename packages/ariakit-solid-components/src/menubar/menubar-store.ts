import * as Core from "@ariakit/components/menubar/menubar-store";
import { createStore } from "@ariakit/solid-store";
import type { CompositeStoreOptions } from "../composite/composite-store.ts";
import {
  useCompositeStoreOptions,
  useCompositeStoreProps,
} from "../composite/composite-store.ts";

export type {
  MenubarStore,
  MenubarStoreFunctions,
  MenubarStoreState,
} from "@ariakit/components/menubar/menubar-store";

export function useMenubarStoreProps<T extends Core.MenubarStore>(
  store: T,
  props: MenubarStoreProps,
) {
  return useCompositeStoreProps(store, props);
}

/**
 * Creates a menubar store and binds its controlled props to the Solid owner.
 */
export function createMenubarStore(props: MenubarStoreProps = {}) {
  const options = useCompositeStoreOptions(props);
  const store = createStore(Core.createMenubarStore, options);
  return useMenubarStoreProps(store, props);
}

export const useMenubarStore = createMenubarStore;

export interface MenubarStoreOptions
  extends Core.MenubarStoreOptions, CompositeStoreOptions {}

export interface MenubarStoreProps
  extends MenubarStoreOptions, Core.MenubarStoreProps {}
