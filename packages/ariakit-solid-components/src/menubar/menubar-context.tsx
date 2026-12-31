import { createStoreContext } from "@ariakit/solid-utils";
import {
  CompositeContextProvider,
  CompositeScopedContextProvider,
} from "../composite/composite-context.tsx";
import type { MenubarStore } from "./menubar-store.ts";

const ctx = createStoreContext<MenubarStore>(
  [CompositeContextProvider],
  [CompositeScopedContextProvider],
);

/** Returns the nearest menubar store. */
export const useMenubarContext = ctx.useContext;

export const useMenubarScopedContext = ctx.useScopedContext;

export const useMenubarProviderContext = ctx.useProviderContext;

export const MenubarContextProvider = ctx.ContextProvider;

export const MenubarScopedContextProvider = ctx.ScopedContextProvider;
