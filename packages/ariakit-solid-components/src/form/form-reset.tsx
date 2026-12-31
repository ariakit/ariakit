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

export function useFormReset<T extends ValidComponent = TagName>(
  props?: FormResetProps<T>,
): Props<T>;
export function useFormReset(props: FormResetProps = {}) {
  const store = useFormSource(props, "FormReset");
  const submitting = useStoreState(store, "submitting");

  return useButton<TagName>(
    merge(omit(props, "store"), {
      get type() {
        return props.type ?? ("reset" as const);
      },
      get disabled() {
        return props.disabled ?? submitting();
      },
    }),
  );
}

/** Resets the form when submission is idle. */
export function FormReset<T extends ValidComponent = TagName>(
  props: FormResetProps<T>,
) {
  return createInstance(TagName, useFormReset(props as FormResetProps));
}

export interface FormResetOptions<
  T extends ValidComponent = TagName,
> extends ButtonOptions<T> {
  store?: FormStore;
}

export type FormResetProps<T extends ValidComponent = TagName> = Props<
  T,
  FormResetOptions<T>
>;
