import {
  callEvent,
  createInstance,
  createMergedRef,
} from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { createRenderEffect, createSignal, merge, omit } from "solid-js";
import { useFocusable } from "../focusable/focusable.tsx";
import type { FocusableOptions } from "../focusable/focusable.tsx";
import { useFieldState, valueSubscription } from "./__field-state.ts";
import { useFormItemContext } from "./form-context.tsx";
import { useFormControl } from "./form-control.tsx";
import type { FormControlOptions } from "./form-control.tsx";

const TagName = "input";
type TagName = typeof TagName;
type HTMLType = HTMLElementTagNameMap[TagName];

export function useFormInput<T extends ValidComponent = TagName>(
  props: FormInputProps<T>,
): Props<T>;
export function useFormInput(props: FormInputProps) {
  const { store, name } = useFormItemContext(props, "FormInput");
  const field = useFieldState(store, name, valueSubscription, (form, key) =>
    form.getValue<string | number>(key),
  );
  const value = () => props.value ?? field() ?? "";
  const [element, setElement] = createSignal<HTMLType>();
  const ref = createMergedRef(props, setElement);
  const [changed, invalidate] = createSignal(undefined, { equals: false });

  // The browser already changed the DOM, even if the owner rejects the edit and
  // the field signal stays equal to its previous value.
  createRenderEffect(
    () => {
      changed();
      return { node: element(), current: String(value()) };
    },
    ({ node, current }) => {
      if (node && node.value !== current) {
        node.value = current;
      }
    },
  );

  const onInput: JSX.InputEventHandler<HTMLType, InputEvent> = (event) => {
    callEvent(props.onInput, event);
    if (!event.defaultPrevented) {
      store().setValue(name(), event.currentTarget.value);
    }
    invalidate(undefined);
  };

  const onChange: JSX.ChangeEventHandler<HTMLType, Event> = (event) => {
    callEvent(props.onChange, event);
    if (!event.defaultPrevented) {
      store().setValue(name(), event.currentTarget.value);
    }
    invalidate(undefined);
  };

  const input = useFocusable<TagName>(
    merge(omit(props, "store", "name"), {
      get value() {
        return value();
      },
      get ref() {
        return ref();
      },
      onInput,
      onChange,
    }),
    TagName,
  );

  return useFormControl<TagName>(
    merge(input, {
      get store() {
        return store();
      },
      get name() {
        return name();
      },
    }),
  );
}

/** Binds a text input to its form field on each input event. */
export function FormInput<T extends ValidComponent = TagName>(
  props: FormInputProps<T>,
) {
  return createInstance(TagName, useFormInput(props as FormInputProps));
}

export interface FormInputOptions<T extends ValidComponent = TagName>
  extends FormControlOptions<T>, FocusableOptions<T> {}
export type FormInputProps<T extends ValidComponent = TagName> = Props<
  T,
  FormInputOptions<T>
>;
