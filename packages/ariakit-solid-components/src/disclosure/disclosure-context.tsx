import { createStoreContext } from "@ariakit/solid-utils";
import { invariant } from "@ariakit/utils";
import type { DisclosureStore } from "./disclosure-store.ts";

// The core store tracks the element by identity. Keep its reactive id available
// to triggers when the id changes without replacing that element.
export const disclosureContentIds = new WeakMap<
  HTMLElement,
  () => string | false
>();

const ctx = createStoreContext<DisclosureStore>();

/** Returns the store from the nearest disclosure context, if any. */
export const useDisclosureContext = ctx.useContext;
export const useDisclosureScopedContext = ctx.useScopedContext;
export const useDisclosureProviderContext = ctx.useProviderContext;
export const DisclosureContextProvider = ctx.ContextProvider;
export const DisclosureScopedContextProvider = ctx.ScopedContextProvider;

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
