import * as Core from "@ariakit/components/tab/tab-store";
import { createStore, createStoreProps } from "@ariakit/solid-store";
import { init } from "@ariakit/store";
import { createMemo, isStatic, merge, onCleanup, untrack } from "solid-js";
import { useComboboxContext } from "../combobox/combobox-context.tsx";
import type { CompositeStoreOptions } from "../composite/composite-store.ts";
import {
  useCompositeStoreOptions,
  useCompositeStoreProps,
} from "../composite/composite-store.ts";
import { useSelectContext } from "../select/select-context.tsx";

export type {
  TabStoreItem,
  TabStorePanel,
  TabStoreState,
} from "@ariakit/components/tab/tab-store";

export interface TabStoreOptions
  extends Core.TabStoreOptions, CompositeStoreOptions<Core.TabStoreItem> {
  /** Called when the selected tab changes. */
  setSelectedId?: (selectedId: Core.TabStoreState["selectedId"]) => void;
}

export interface TabStoreProps extends TabStoreOptions, Core.TabStoreProps {}

export interface TabStoreFunctions
  extends
    Core.TabStoreFunctions,
    Pick<TabStoreOptions, "composite" | "combobox"> {}

export interface TabStore extends Core.TabStore, TabStoreFunctions {}

export function useTabStoreProps<T extends Core.TabStore>(
  store: T,
  props: TabStoreProps,
) {
  useCompositeStoreProps(store, props);
  createStoreProps(store, props, "selectedId", "setSelectedId");
  createStoreProps(store, props, "selectOnMove");

  // Panel registrations live in a separate collection with its own lifecycle.
  onCleanup(init(store.panels));

  return Object.assign(store, {
    composite: props.composite,
    combobox: props.combobox,
  });
}

// Core captures the parent's item registry and selection subscriptions at
// construction. Solid callers can retain one view, but components need the
// actual store identity to re-register their elements when the links change.
const linkedStores = new WeakMap<object, () => TabStore>();

export function getCurrentTabStore(store: TabStore) {
  return linkedStores.get(store)?.() ?? store;
}

/** Creates a tab store and binds controlled props to the Solid owner. */
export function createTabStore(props: TabStoreProps = {}): TabStore {
  const combobox = useComboboxContext();
  const composite = useSelectContext() ?? combobox;

  const create = () => {
    const parent = props.store;
    const links = {
      store: parent && (linkedStores.get(parent)?.() ?? parent),
      composite: props.composite === undefined ? composite : props.composite,
      combobox: props.combobox === undefined ? combobox : props.combobox,
    };

    const options = useCompositeStoreOptions(
      merge(props, links),
      links.composite,
      links.combobox,
    );

    const store = createStore(Core.createTabStore, options);
    return useTabStoreProps(store, options);
  };

  const fixed = untrack(
    () =>
      isStatic(props, "store") &&
      isStatic(props, "composite") &&
      isStatic(props, "combobox") &&
      (!props.store || !linkedStores.has(props.store)),
  );

  if (fixed) {
    return untrack(create);
  }

  const current = createMemo(create);
  const store = merge(current, { panels: merge(() => current().panels) });
  linkedStores.set(store, current);
  return store;
}

export const useTabStore = createTabStore;
