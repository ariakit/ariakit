import { useStoreState } from "@ariakit/solid-store";
import type { ToPrimitive } from "@ariakit/utils";
import type { JSX } from "@solidjs/web";
import {
  useComboboxContext,
  useComboboxStoreSource,
} from "./combobox-context.tsx";
import type {
  ComboboxStore,
  ComboboxStoreSelectedValue,
} from "./combobox-store.ts";

type Value = ComboboxStoreSelectedValue;

/** Renders the current selection or a fallback for an empty selection. */
export function ComboboxSelectedValue<T extends Value = Value>(
  props: ComboboxSelectedValueProps<T> = {},
) {
  const store = useComboboxStoreSource(
    props,
    "ComboboxSelectedValue",
    useComboboxContext(),
  );

  const selected = useStoreState(store, "selectedValue");
  const value = () => (selected().length ? selected() : props.fallback);

  return (
    <>
      {props.children
        ? props.children((value() ?? "") as ToPrimitive<T>)
        : value()}
    </>
  );
}

export interface ComboboxSelectedValueProps<T extends Value = Value> {
  store?: ComboboxStore<T>;
  fallback?: T;
  children?: (value: ToPrimitive<T>) => JSX.Element;
}
