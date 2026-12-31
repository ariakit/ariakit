import { useStoreState } from "@ariakit/solid-store";
import type { JSX } from "@solidjs/web";
import {
  useComboboxContext,
  useComboboxStoreSource,
} from "./combobox-context.tsx";
import type { ComboboxStore } from "./combobox-store.ts";

/** Renders the current input text, optionally through a child function. */
export function ComboboxInputValue(props: ComboboxInputValueProps = {}) {
  const store = useComboboxStoreSource(
    props,
    "ComboboxInputValue",
    useComboboxContext(),
  );

  const value = useStoreState(store, "inputValue");
  return <>{props.children ? props.children(value()) : value()}</>;
}

export interface ComboboxInputValueProps {
  store?: ComboboxStore;
  children?: (value: string) => JSX.Element;
}
