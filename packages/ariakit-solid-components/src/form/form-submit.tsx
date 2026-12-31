import { useStoreState } from "@ariakit/solid-store";
import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge, omit } from "solid-js";
import { useButton } from "../button/button.tsx";
import type { ButtonOptions } from "../button/button.tsx";
import { useFormSource } from "./form-context.tsx";
import type { FormStore } from "./form-store.ts";

const TagName = "button";
type TagName = typeof TagName;

export function useFormSubmit<T extends ValidComponent = TagName>(
  props?: FormSubmitProps<T>,
): Props<T>;
export function useFormSubmit(props: FormSubmitProps = {}) {
  const store = useFormSource(props, "FormSubmit");
  const submitting = useStoreState(store, "submitting");

  return useButton<TagName>(
    merge(omit(props, "store"), {
      get type() {
        return props.type ?? ("submit" as const);
      },
      get disabled() {
        return props.disabled ?? submitting();
      },
      get accessibleWhenDisabled() {
        return props.accessibleWhenDisabled ?? true;
      },
    }),
  );
}

/** Submits the form and stays accessible while submission is pending. */
export function FormSubmit<T extends ValidComponent = TagName>(
  props: FormSubmitProps<T>,
) {
  return createInstance(TagName, useFormSubmit(props as FormSubmitProps));
}

export interface FormSubmitOptions<
  T extends ValidComponent = TagName,
> extends ButtonOptions<T> {
  store?: FormStore;
}

export type FormSubmitProps<T extends ValidComponent = TagName> = Props<
  T,
  FormSubmitOptions<T>
>;
