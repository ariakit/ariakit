import type { JSX } from "@solidjs/web";
import { createContext, Show, useContext } from "solid-js";
import type { CollectionStore } from "./collection-store.ts";

export const CollectionContextProvider = createContext<CollectionStore | null>(
  null,
);
const ScopedContext = createContext<CollectionStore | null>(null);

/** Returns the nearest collection or collection provider's store. */
export function useCollectionContext() {
  return useContext(CollectionContextProvider) ?? undefined;
}

export function useCollectionScopedContext(onlyScoped = false) {
  return (
    useContext(ScopedContext) ??
    (onlyScoped ? undefined : useCollectionContext())
  );
}

export function useCollectionProviderContext() {
  const store = useCollectionContext();
  if (store === useContext(ScopedContext)) return;
  return store;
}

export function CollectionScopedContextProvider(props: {
  value?: CollectionStore;
  children?: JSX.Element;
}) {
  // A nested collection without its own store still starts a new scope.
  function scope(store?: CollectionStore) {
    return (
      <ScopedContext value={store ?? null}>
        <CollectionContextProvider value={store ?? null}>
          {props.children}
        </CollectionContextProvider>
      </ScopedContext>
    );
  }
  return (
    <Show when={props.value} keyed fallback={scope()}>
      {scope}
    </Show>
  );
}
