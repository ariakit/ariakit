import * as Core from "@ariakit/components/menu/menu-store";
import { createStore, createStoreProps } from "@ariakit/solid-store";
import type { BivariantCallback, PickRequired } from "@ariakit/utils";
import { merge, untrack } from "solid-js";
import { useComboboxProviderContext } from "../combobox/combobox-context.tsx";
import type { CompositeStoreOptions } from "../composite/composite-store.ts";
import {
  useCompositeStoreOptions,
  useCompositeStoreProps,
} from "../composite/composite-store.ts";
import type { HovercardStoreOptions } from "../hovercard/hovercard-store.ts";
import { useHovercardStoreProps } from "../hovercard/hovercard-store.ts";
import { useMenubarContext } from "../menubar/menubar-context.tsx";
import { useMenuContext } from "./menu-context.tsx";

export type {
  MenuStore,
  MenuStoreFunctions,
  MenuStoreState,
  MenuStoreValues,
} from "@ariakit/components/menu/menu-store";

export function useMenuStoreProps<T extends Core.MenuStore>(
  store: T,
  props: MenuStoreProps,
) {
  createStoreProps(store, props, "values", "setValues");
  useCompositeStoreProps(store, props);
  useHovercardStoreProps(store, props);
  return store;
}

/**
 * Creates a menu, inheriting the enclosing menu, menubar and combobox unless
 * explicitly detached.
 */
export function createMenuStore<
  T extends Core.MenuStoreValues = Core.MenuStoreValues,
>(
  props: PickRequired<MenuStoreProps<T>, "values" | "defaultValues">,
): Core.MenuStore<T>;
export function createMenuStore(props?: MenuStoreProps): Core.MenuStore;
export function createMenuStore(props: MenuStoreProps = {}) {
  const parent = useMenuContext();
  const menubar = useMenubarContext();
  const combobox = useComboboxProviderContext();

  const linked = merge(props, {
    get parent() {
      return props.parent === undefined ? parent : props.parent;
    },
    get menubar() {
      return props.menubar === undefined ? menubar : props.menubar;
    },
    get combobox() {
      return props.combobox === undefined ? combobox : props.combobox;
    },
  });

  const options = useCompositeStoreOptions(
    linked,
    untrack(() => linked.combobox),
  );
  const store = createStore(Core.createMenuStore, options);

  return useMenuStoreProps(store, props);
}

export const useMenuStore = createMenuStore;

export interface MenuStoreOptions<
  T extends Core.MenuStoreValues = Core.MenuStoreValues,
>
  extends
    Core.MenuStoreOptions<T>,
    CompositeStoreOptions,
    HovercardStoreOptions {
  /** Called when the selection of a checkbox or radio item changes. */
  setValues?: BivariantCallback<(values: T) => void>;
}

export interface MenuStoreProps<
  T extends Core.MenuStoreValues = Core.MenuStoreValues,
>
  extends MenuStoreOptions<T>, Core.MenuStoreProps<T> {}
