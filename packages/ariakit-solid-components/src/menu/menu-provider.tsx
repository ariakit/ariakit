import type { JSX } from "@solidjs/web";
import { createMemo, merge, omit } from "solid-js";
import { MenuContextProvider } from "./menu-context.tsx";
import type { MenuStoreProps, MenuStoreValues } from "./menu-store.ts";
import { createMenuStore } from "./menu-store.ts";

/** Provides a shared menu store to its button and content. */
export function MenuProvider<T extends MenuStoreValues = MenuStoreValues>(
  props: MenuProviderProps<T> = {},
) {
  const options = omit(props, "children");
  // Only the store links are captured at construction. Replacing a link also
  // rebinds descendant registrations to the new owner.
  const store = createMemo(() => {
    const { store, parent, menubar, combobox, popover, disclosure } = options;
    return createMenuStore(
      merge(options, { store, parent, menubar, combobox, popover, disclosure }),
    );
  });

  return (
    <MenuContextProvider value={store()}>{props.children}</MenuContextProvider>
  );
}

export interface MenuProviderProps<
  T extends MenuStoreValues = MenuStoreValues,
> extends MenuStoreProps<T> {
  children?: JSX.Element;
}
