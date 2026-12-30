import { invariant } from "@ariakit/utils";
import type { JSX } from "@solidjs/web";
import { createContext, Show, useContext } from "solid-js";
import type { DisclosureStore } from "./disclosure-store.ts";

// The core store tracks the element by identity. Keep its reactive id available
// to triggers when the id changes without replacing that element.
export const disclosureContentIds = new WeakMap<
  HTMLElement,
  () => string | false
>();

export const DisclosureContextProvider = createContext<DisclosureStore | null>(
  null,
);
const ScopedContext = createContext<DisclosureStore | null>(null);

/** Returns the store from the nearest disclosure provider, if any. */
export function useDisclosureContext() {
  return useContext(DisclosureContextProvider) ?? undefined;
}

export function useDisclosureScopedContext(onlyScoped = false) {
  return (
    useContext(ScopedContext) ??
    (onlyScoped ? undefined : useDisclosureContext())
  );
}

export function useDisclosureProviderContext() {
  const store = useDisclosureContext();
  if (store === useContext(ScopedContext)) return;
  return store;
}

export function DisclosureScopedContextProvider(props: {
  value: DisclosureStore;
  children?: JSX.Element;
}) {
  return (
    <Show when={props.value} keyed>
      {(store) => (
        <ScopedContext value={store}>
          <DisclosureContextProvider value={store}>
            {props.children}
          </DisclosureContextProvider>
        </ScopedContext>
      )}
    </Show>
  );
}

/** A nested trigger requires its own provider or an explicit store. */
export function useDisclosureStoreSource(
  props: { store?: DisclosureStore },
  component: string,
) {
  const context = useDisclosureProviderContext();
  return () => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        `${component} must receive a \`store\` prop or be wrapped in a DisclosureProvider component.`,
    );
    return store;
  };
}
