import { callEvent, createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { merge, omit } from "solid-js";
import { useRadio } from "../radio/radio.tsx";
import type { RadioOptions } from "../radio/radio.tsx";
import { useFieldState, valueSubscription } from "./__field-state.ts";
import { useFormItemContext } from "./form-context.tsx";
import { useFormControl } from "./form-control.tsx";
import type { FormControlOptions } from "./form-control.tsx";

const TagName = "input";
type TagName = typeof TagName;

export function useFormRadio<T extends ValidComponent = TagName>(
  props: FormRadioProps<T>,
): Props<T>;
export function useFormRadio(props: FormRadioProps) {
  const { store, name } = useFormItemContext(props, "FormRadio");
  const value = useFieldState(store, name, valueSubscription, (form, key) =>
    form.getValue<unknown>(key),
  );

  const onChange: JSX.ChangeEventHandler<HTMLInputElement, Event> = (event) => {
    callEvent(props.onChange, event);
    if (!event.defaultPrevented) {
      store().setValue(name(), props.value);
    }
  };

  const radio = useRadio<TagName>(
    merge(omit(props, "store", "name", "getItem", "shouldRegisterItem"), {
      get name() {
        return name();
      },
      get checked() {
        return props.checked ?? value() === props.value;
      },
      shouldRegisterItem: false,
      onChange,
    }),
  );

  return useFormControl<TagName>(
    merge(radio, {
      get store() {
        return store();
      },
      get name() {
        return name();
      },
      get getItem() {
        return props.getItem;
      },
      get shouldRegisterItem() {
        return props.shouldRegisterItem;
      },
      get "aria-labelledby"() {
        return props["aria-labelledby"];
      },
    }),
  );
}

/** Selects a single value for the named field. */
export function FormRadio<T extends ValidComponent = TagName>(
  props: FormRadioProps<T>,
) {
  return createInstance(TagName, useFormRadio(props as FormRadioProps));
}

export interface FormRadioOptions<T extends ValidComponent = TagName>
  extends FormControlOptions<T>, Omit<RadioOptions<T>, "store" | "name"> {}
export type FormRadioProps<T extends ValidComponent = TagName> = Props<
  T,
  FormRadioOptions<T>
>;
