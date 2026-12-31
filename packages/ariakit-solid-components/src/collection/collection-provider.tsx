import type { JSX } from "@solidjs/web";
import { omit } from "solid-js";
import { CollectionContextProvider } from "./collection-context.tsx";
import { createCollectionStore } from "./collection-store.ts";
import type {
  CollectionStoreItem,
  CollectionStoreProps,
} from "./collection-store.ts";

/** Shares a collection store with descendant items and collections. */
export function CollectionProvider<
  T extends CollectionStoreItem = CollectionStoreItem,
>(props: CollectionProviderProps<T> = {}) {
  const store = createCollectionStore(omit(props, "children"));

  return (
    <CollectionContextProvider value={store}>
      {props.children}
    </CollectionContextProvider>
  );
}

export interface CollectionProviderProps<
  T extends CollectionStoreItem = CollectionStoreItem,
> extends CollectionStoreProps<T> {
  children?: JSX.Element;
}
