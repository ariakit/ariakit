import { createStoreContext } from "@ariakit/solid-utils";
import { createContext } from "solid-js";
import type { Accessor } from "solid-js";
import {
  CompositeContextProvider,
  CompositeScopedContextProvider,
} from "../composite/composite-context.tsx";
import {
  HovercardContextProvider,
  HovercardScopedContextProvider,
} from "../hovercard/hovercard-context.tsx";
import type { MenuStore } from "./menu-store.ts";

const menu = createStoreContext<MenuStore>(
  [CompositeContextProvider, HovercardContextProvider],
  [CompositeScopedContextProvider, HovercardScopedContextProvider],
);

/** Returns the nearest menu store. */
export const useMenuContext = menu.useContext;
export const useMenuScopedContext = menu.useScopedContext;
export const useMenuProviderContext = menu.useProviderContext;
export const MenuContextProvider = menu.ContextProvider;
export const MenuScopedContextProvider = menu.ScopedContextProvider;

export {
  useMenubarContext as useMenuBarContext,
  useMenubarScopedContext as useMenuBarScopedContext,
  useMenubarProviderContext as useMenuBarProviderContext,
  MenubarContextProvider as MenuBarContextProvider,
  MenubarScopedContextProvider as MenuBarScopedContextProvider,
} from "../menubar/menubar-context.tsx";

export const MenuItemCheckedContext = createContext<Accessor<boolean> | null>(
  null,
);
export const MenuListRoleContext = createContext<{
  store: MenuStore;
  role: string | undefined;
} | null>(null);

export const MenuListHiddenContext = createContext<Accessor<boolean>>(
  () => false,
);
