import type { JSX } from "@solidjs/web";
import { createMemo, merge, omit } from "solid-js";
import { ToolbarContextProvider } from "./toolbar-context.tsx";
import { createToolbarStore } from "./toolbar-store.ts";
import type { ToolbarStoreProps } from "./toolbar-store.ts";

/** Shares a toolbar store with descendants. */
export function ToolbarProvider(props: ToolbarProviderProps = {}) {
  const options = omit(props, "children");
  // The core composite binds its item registry to the parent at creation.
  const parent = createMemo(() => options.store);
  const store = createMemo(() =>
    createToolbarStore(merge(options, { store: parent() })),
  );

  return (
    <ToolbarContextProvider value={store()}>
      {props.children}
    </ToolbarContextProvider>
  );
}

export interface ToolbarProviderProps extends ToolbarStoreProps {
  children?: JSX.Element;
}
