import type * as Core from "@ariakit/components/dialog/dialog-store";
import {
  createDisclosureStore,
  useDisclosureStoreProps,
} from "../disclosure/disclosure-store.ts";
import type { DisclosureStoreOptions } from "../disclosure/disclosure-store.ts";

export type {
  DialogStore,
  DialogStoreFunctions,
  DialogStoreState,
} from "@ariakit/components/dialog/dialog-store";

export interface DialogStoreOptions
  extends Core.DialogStoreOptions, DisclosureStoreOptions {}

export interface DialogStoreProps
  extends DialogStoreOptions, Core.DialogStoreProps {}

const bindings = new WeakMap<object, DialogStoreProps>();

/**
 * Whether the parent store's owner decides when a hide request takes effect.
 */
export function hasControlledParent(store: Core.DialogStore) {
  const parent = bindings.get(store)?.store;
  if (!parent) return false;
  const props = bindings.get(parent);
  return props?.open !== undefined && !!props.setOpen;
}

/** Binds a derived store's visibility to its Solid props. */
export function useDialogStoreProps<T extends Core.DialogStore>(
  store: T,
  props: DialogStoreProps,
) {
  useDisclosureStoreProps(store, props);
  bindings.set(store, props);
  return store;
}

/** Creates a dialog store with reactive disclosure and parent store links. */
export function createDialogStore(
  props: DialogStoreProps = {},
): Core.DialogStore {
  // The core dialog store is a disclosure store with the same state and
  // actions.
  const store = createDisclosureStore(props);
  bindings.set(store, props);
  return store;
}

export const useDialogStore = createDialogStore;
