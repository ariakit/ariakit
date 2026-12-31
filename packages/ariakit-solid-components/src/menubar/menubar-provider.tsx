import type { JSX } from "@solidjs/web";
import { createMemo, merge, omit } from "solid-js";
import { MenubarContextProvider } from "./menubar-context.tsx";
import { createMenubarStore } from "./menubar-store.ts";
import type { MenubarStoreProps } from "./menubar-store.ts";

/** Shares a menubar store with descendants. */
export function MenubarProvider(props: MenubarProviderProps = {}) {
  const options = omit(props, "children");
  // The core composite binds its item registry to the parent at creation.
  const parent = createMemo(() => options.store);
  const store = createMemo(() =>
    createMenubarStore(merge(options, { store: parent() })),
  );

  return (
    <MenubarContextProvider value={store()}>
      {props.children}
    </MenubarContextProvider>
  );
}

export interface MenubarProviderProps extends MenubarStoreProps {
  children?: JSX.Element;
}
