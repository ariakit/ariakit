import { createStoreContext } from "@ariakit/solid-utils";
import type { CollectionStore } from "./collection-store.ts";

const ctx = createStoreContext<CollectionStore>();

/** Returns the store from the nearest collection context, if any. */
export const useCollectionContext = ctx.useContext;
export const useCollectionScopedContext = ctx.useScopedContext;
export const useCollectionProviderContext = ctx.useProviderContext;
export const CollectionContextProvider = ctx.ContextProvider;
export const CollectionScopedContextProvider = ctx.ScopedContextProvider;
