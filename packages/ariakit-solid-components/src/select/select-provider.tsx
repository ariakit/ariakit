import type { JSX } from "@solidjs/web";
import { createMemo, merge, omit } from "solid-js";
import { SelectContextProvider } from "./select-context.tsx";
import type { SelectStoreProps, SelectStoreValue } from "./select-store.ts";
import { createSelectStore } from "./select-store.ts";

/** Shares a select store with its trigger, popup and items. */
export function SelectProvider<T extends SelectStoreValue = SelectStoreValue>(
  props: SelectProviderProps<T> = {},
) {
  const options = omit(props, "children");
  // Core captures its linked stores at construction. Only changing a link
  // should replace the provider's store and its descendant registrations.
  const store = createMemo(() => {
    const { store, combobox, disclosure, popover } = options;
    return createSelectStore(
      merge(options, { store, combobox, disclosure, popover }),
    );
  });

  return (
    <SelectContextProvider value={store()}>
      {props.children}
    </SelectContextProvider>
  );
}

export interface SelectProviderProps<
  T extends SelectStoreValue = SelectStoreValue,
> extends SelectStoreProps<T> {
  children?: JSX.Element;
}
