import type { JSX } from "@solidjs/web";
import { omit } from "solid-js";
import { DisclosureContextProvider } from "./disclosure-context.tsx";
import { createDisclosureStore } from "./disclosure-store.ts";
import type { DisclosureStoreProps } from "./disclosure-store.ts";

/** Shares a store between a disclosure button and its content. */
export function DisclosureProvider(props: DisclosureProviderProps = {}) {
  const store = createDisclosureStore(omit(props, "children"));

  return (
    <DisclosureContextProvider value={store}>
      {props.children}
    </DisclosureContextProvider>
  );
}

export interface DisclosureProviderProps extends DisclosureStoreProps {
  children?: JSX.Element;
}
