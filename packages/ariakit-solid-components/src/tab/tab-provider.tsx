import type { JSX } from "@solidjs/web";
import { omit } from "solid-js";
import { TabContextProvider } from "./tab-context.tsx";
import type { TabStoreProps } from "./tab-store.ts";
import { createTabStore, getCurrentTabStore } from "./tab-store.ts";

/** Shares tab selection and panel registrations with descendants. */
export function TabProvider(props: TabProviderProps = {}) {
  const store = createTabStore(omit(props, "children"));

  return (
    <TabContextProvider value={getCurrentTabStore(store)}>
      {props.children}
    </TabContextProvider>
  );
}

export interface TabProviderProps extends TabStoreProps {
  children?: JSX.Element;
}
