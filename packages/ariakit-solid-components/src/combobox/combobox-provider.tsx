import type { JSX } from "@solidjs/web";
import { createMemo, merge, omit } from "solid-js";
import { ComboboxContextProvider } from "./combobox-context.tsx";
import { createComboboxStore } from "./combobox-store.ts";
import type {
  ComboboxStoreProps,
  ComboboxStoreSelectedValue,
} from "./combobox-store.ts";

type Value = ComboboxStoreSelectedValue;

/** Shares the combobox store with its controls and popup. */
export function ComboboxProvider<T extends Value = Value>(
  props: ComboboxProviderProps<T> = {},
) {
  const options = omit(props, "children");
  // Core captures its linked stores at construction. Rebind only on link
  // changes.
  const store = createMemo(() => {
    const { store, tag, popover, disclosure } = options;
    return createComboboxStore(
      merge(options, { store, tag, popover, disclosure }),
    );
  });

  return (
    <ComboboxContextProvider value={store()}>
      {props.children}
    </ComboboxContextProvider>
  );
}

export interface ComboboxProviderProps<
  T extends Value = Value,
> extends ComboboxStoreProps<T> {
  // Infer selection from selectedValue or defaultSelectedValue. Inferring it
  // through the partial state of a linked store collapses unions to string.
  store?: NoInfer<ComboboxStoreProps<T>["store"]>;
  children?: JSX.Element;
}
