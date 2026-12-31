import type { JSX } from "@solidjs/web";
import { omit } from "solid-js";
import { FormContextProvider } from "./form-context.tsx";
import { createFormStore } from "./form-store.ts";
import type { FormStoreProps, FormStoreValues } from "./form-store.ts";

/** Shares a single form store with its descendant controls. */
export function FormProvider<T extends FormStoreValues = FormStoreValues>(
  props: FormProviderProps<T> = {},
) {
  const store = createFormStore(omit(props, "children"));
  return (
    <FormContextProvider value={store}>{props.children}</FormContextProvider>
  );
}

export interface FormProviderProps<
  T extends FormStoreValues = FormStoreValues,
> extends FormStoreProps<T> {
  children?: JSX.Element;
}
