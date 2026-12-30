import { createStoreContext } from "@ariakit/solid-utils";
import {
  CompositeContextProvider,
  CompositeScopedContextProvider,
} from "../composite/composite-context.tsx";
import type { ToolbarStore } from "./toolbar-store.ts";

const ctx = createStoreContext<ToolbarStore>(
  [CompositeContextProvider],
  [CompositeScopedContextProvider],
);

/** Returns the nearest toolbar store. */
export const useToolbarContext = ctx.useContext;

export const useToolbarScopedContext = ctx.useScopedContext;

export const useToolbarProviderContext = ctx.useProviderContext;

export const ToolbarContextProvider = ctx.ContextProvider;

export const ToolbarScopedContextProvider = ctx.ScopedContextProvider;
