import type { JSX } from "@solidjs/web";
import { createMemo, isStatic, merge, omit, untrack } from "solid-js";
import { CompositeContextProvider } from "./composite-context.tsx";
import { createCompositeStore } from "./composite-store.ts";
import type {
  CompositeStoreItem,
  CompositeStoreProps,
} from "./composite-store.ts";

function createProviderStore(options: CompositeStoreProps) {
  if (untrack(() => isStatic(options, "store"))) {
    const store = createCompositeStore(options);
    return () => store;
  }

  // The core store captures the parent's item registry and move requests.
  // Recreate the link only when the provider receives a different parent.
  const parent = createMemo(() => options.store);

  return createMemo(() =>
    createCompositeStore(merge(options, { store: parent() })),
  );
}

/** Shares a composite store with descendant items and composites. */
export function CompositeProvider<
  T extends CompositeStoreItem = CompositeStoreItem,
>(props: CompositeProviderProps<T> = {}) {
  const store = createProviderStore(omit(props, "children"));

  return (
    <CompositeContextProvider value={store()}>
      {props.children}
    </CompositeContextProvider>
  );
}

export interface CompositeProviderProps<
  T extends CompositeStoreItem = CompositeStoreItem,
> extends CompositeStoreProps<T> {
  children?: JSX.Element;
}
