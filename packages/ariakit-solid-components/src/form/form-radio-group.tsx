import { createInstance } from "@ariakit/solid-utils";
import type { Props, WrapInstance } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { createSignal, merge } from "solid-js";
import { CompositeScopedContextProvider } from "../composite/composite-context.tsx";
import { RadioGroupChangeContext } from "../radio/radio-context.tsx";
import { useFormGroup } from "./form-group.tsx";
import type { FormGroupOptions } from "./form-group.tsx";

const TagName = "div";
type TagName = typeof TagName;

export function useFormRadioGroup<T extends ValidComponent = TagName>(
  props?: FormRadioGroupProps<T>,
): Props<T>;
export function useFormRadioGroup(props: FormRadioGroupProps = {}) {
  // The browser unchecks the old selection before firing change. Reconcile the
  // whole group when the owner declines the new value.
  const [read, notify] = createSignal<void>(undefined, { equals: false });
  const changes = { read, notify };

  const wrapInstance: WrapInstance = (render) => (
    <CompositeScopedContextProvider value={undefined}>
      <RadioGroupChangeContext value={changes}>
        {props.wrapInstance ? props.wrapInstance(render) : render()}
      </RadioGroupChangeContext>
    </CompositeScopedContextProvider>
  );

  return useFormGroup<TagName>(
    merge(props, {
      get role() {
        return props.role ?? "radiogroup";
      },
      wrapInstance,
    }),
  );
}

/** Groups radios without registering them in an ancestor composite widget. */
export function FormRadioGroup<T extends ValidComponent = TagName>(
  props: FormRadioGroupProps<T>,
) {
  return createInstance(
    TagName,
    useFormRadioGroup(props as FormRadioGroupProps),
  );
}

export type FormRadioGroupOptions<T extends ValidComponent = TagName> =
  FormGroupOptions<T>;
export type FormRadioGroupProps<T extends ValidComponent = TagName> = Props<
  T,
  FormRadioGroupOptions<T>
>;
