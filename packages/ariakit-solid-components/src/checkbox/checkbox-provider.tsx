import type { JSX } from "@solidjs/web";
import { omit } from "solid-js";
import { CheckboxContextProvider } from "./checkbox-context.tsx";
import { createCheckboxStore } from "./checkbox-store.ts";
import type {
  CheckboxStoreProps,
  CheckboxStoreValue,
} from "./checkbox-store.ts";

/** Shares one checkbox store with all descendant checkboxes. */
export function CheckboxProvider<
  T extends CheckboxStoreValue = CheckboxStoreValue,
>(props: CheckboxProviderProps<T> = {}) {
  const store = createCheckboxStore(omit(props, "children"));

  return (
    <CheckboxContextProvider value={store}>
      {props.children}
    </CheckboxContextProvider>
  );
}

export interface CheckboxProviderProps<
  T extends CheckboxStoreValue = CheckboxStoreValue,
> extends CheckboxStoreProps<T> {
  children?: JSX.Element;
}
