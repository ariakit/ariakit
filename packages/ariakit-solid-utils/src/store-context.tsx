import type { JSX } from "@solidjs/web";
import { createContext, Show, useContext } from "solid-js";

type Provider<T> = (props: {
  value: T | null;
  children: JSX.Element;
}) => JSX.Element;

// All inherited contexts receive the same store. Flatten them once when
// defining the component so overlapping ancestors (e.g. Menu and Popover) don't
// mount the same provider or watch the same store multiple times.
function createProvider<T extends object>(contexts: Set<Provider<T>>) {
  const providers = [...contexts];

  const StoreProvider = (props: {
    value: T | undefined;
    children?: JSX.Element;
  }) => {
    const content = (store: T | null) => {
      const nest = (index: number): JSX.Element => {
        const Provider = providers[index];
        if (!Provider) {
          return props.children;
        }
        return <Provider value={store}>{nest(index + 1)}</Provider>;
      };

      return nest(0);
    };

    // A storeless widget must still shadow the outer widget's contexts.
    return (
      <Show when={props.value} keyed fallback={content(null)}>
        {content}
      </Show>
    );
  };

  StoreProvider.contexts = providers;
  return StoreProvider;
}

/**
 * Shares a store with the contexts of the components it extends. A scoped
 * provider marks a widget boundary so a nested widget doesn't pick up its
 * parent's store. Items can still read the closest widget's context.
 */
export function createStoreContext<T extends object>(
  providers: { contexts: Provider<T>[] }[] = [],
  scopedProviders: { contexts: Provider<T>[] }[] = [],
) {
  const context = createContext<T | null>(null);
  const scopedContext = createContext<T | null>(null);
  const parents = providers.flatMap((provider) => provider.contexts);
  const scopedParents = scopedProviders.flatMap(
    (provider) => provider.contexts,
  );

  return {
    useContext: () => useContext(context) ?? undefined,
    useScopedContext: (onlyScoped = false) =>
      useContext(scopedContext) ??
      (onlyScoped ? undefined : (useContext(context) ?? undefined)),
    useProviderContext: () => {
      const store = useContext(context);
      return store === useContext(scopedContext)
        ? undefined
        : (store ?? undefined);
    },
    ContextProvider: createProvider<T>(new Set([...parents, context])),
    ScopedContextProvider: createProvider<T>(
      new Set([...parents, context, ...scopedParents, scopedContext]),
    ),
  };
}
