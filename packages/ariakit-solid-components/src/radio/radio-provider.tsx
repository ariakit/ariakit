import type { JSX } from "@solidjs/web";
import { createMemo, merge, omit } from "solid-js";
import { RadioContextProvider } from "./radio-context.tsx";
import { createRadioStore } from "./radio-store.ts";
import type { RadioStoreProps } from "./radio-store.ts";

/** Shares a radio store with descendants. */
export function RadioProvider(props: RadioProviderProps = {}) {
  const options = omit(props, "children");
  // The core composite binds its item registry to the parent at creation.
  const parent = createMemo(() => options.store);
  const store = createMemo(() =>
    createRadioStore(merge(options, { store: parent() })),
  );

  return (
    <RadioContextProvider value={store()}>
      {props.children}
    </RadioContextProvider>
  );
}

export interface RadioProviderProps extends RadioStoreProps {
  children?: JSX.Element;
}
