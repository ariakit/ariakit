import { createStoreContext } from "@ariakit/solid-utils";
import { invariant } from "@ariakit/utils";
import {
  CompositeContextProvider,
  CompositeScopedContextProvider,
} from "../composite/composite-context.tsx";
import { getCurrentTabStore } from "./tab-store.ts";
import type { TabStore } from "./tab-store.ts";

const ctx = createStoreContext<TabStore>(
  [CompositeContextProvider],
  [CompositeScopedContextProvider],
);

/** Returns the store from the nearest tab container. */
export const useTabContext = ctx.useContext;
export const useTabScopedContext = ctx.useScopedContext;
export const useTabProviderContext = ctx.useProviderContext;
export const TabContextProvider = ctx.ContextProvider;
export const TabScopedContextProvider = ctx.ScopedContextProvider;

export function useTabStoreSource(
  props: { store?: TabStore },
  component: "TabList" | "TabPanel" | "Tab",
) {
  const context =
    component === "Tab" ? useTabScopedContext() : useTabProviderContext();

  return () => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        (component === "Tab"
          ? "Tab must be wrapped in a TabList component."
          : `${component} must receive a \`store\` prop or be wrapped in a TabProvider component.`),
    );

    return getCurrentTabStore(store);
  };
}
