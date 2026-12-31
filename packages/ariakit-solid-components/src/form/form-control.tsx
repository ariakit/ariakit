import type { StringLike } from "@ariakit/components/form/types";
import { useStoreState } from "@ariakit/solid-store";
import {
  callEvent,
  createInstance,
  createMergedRef,
} from "@ariakit/solid-utils";
import type { Props, WrapInstance } from "@ariakit/solid-utils";
import { cx, getDocument, shallowEqual } from "@ariakit/utils";
import type { BooleanOrCallback } from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import {
  createMemo,
  createRenderEffect,
  createSignal,
  merge,
  omit,
} from "solid-js";
import { useCollectionItem } from "../collection/collection-item.tsx";
import type { CollectionItemOptions } from "../collection/collection-item.tsx";
import { callFocusEvent } from "../composite/utils.ts";
import { getFieldItems } from "./__field-items.ts";
import { useFieldError } from "./__field-state.ts";
import { useFormItem } from "./form-context.tsx";
import type { FormStore } from "./form-store.ts";

const TagName = "input";
type TagName = typeof TagName;
type HTMLType = HTMLElementTagNameMap[TagName];

function getNamedElement(element: HTMLType, name: string) {
  if (element.name === name) {
    return element;
  }
  if (element.form) {
    return element.form.elements.namedItem(name) as HTMLType | null;
  }

  return getDocument(element).getElementsByName(name)[0] as
    | HTMLType
    | undefined;
}

/** Registers a native or custom field without controlling its value. */
export function useFormControl<T extends ValidComponent = TagName>(
  props: FormControlProps<T>,
): Props<T>;
export function useFormControl(props: FormControlProps) {
  const { store, name, itemProps } = useFormItem(props, "FormControl", "field");
  const [element, setElement] = createSignal<HTMLType>();
  const ref = createMergedRef(props, setElement);
  const items = useStoreState(store, "items");

  // Appending a field rebuilds the index, but doesn't change the label or
  // description elements of the existing fields.
  const field = createMemo(() => getFieldItems(items(), name()), {
    equals: shallowEqual,
  });
  const error = useFieldError(store, name);

  // Keep the validator scoped to the rendered node when a hook outlives it.
  const wrapInstance: WrapInstance = (render) => {
    createRenderEffect(
      () => ({ form: store(), node: element(), key: name() }),
      ({ form, node, key }) => {
        if (!node) return;

        return form.onValidate(async () => {
          // Let the browser update validity after the latest input event.
          await Promise.resolve();
          const input = getNamedElement(node, key);
          if (input?.validity && !input.validity.valid) {
            form.setError(key, input.validationMessage);
          }
        });
      },
    );

    return props.wrapInstance ? props.wrapInstance(render) : render();
  };

  const onFocusOut: JSX.FocusEventHandler<HTMLType, FocusEvent> = (event) => {
    callEvent(props.onFocusOut, event);
    if (callFocusEvent(props.onBlur, event)) return;

    const touch = props.touchOnBlur;
    if (typeof touch === "function" ? !touch(event) : touch === false) return;
    store().setFieldTouched(name(), true);
  };

  return useCollectionItem<TagName>(
    merge(omit(props, "store", "name", "touchOnBlur", "onBlur"), itemProps, {
      get name() {
        return name();
      },
      get "aria-labelledby"() {
        if ("aria-labelledby" in props || props["aria-label"] != null) {
          return props["aria-labelledby"];
        }
        return field()?.label?.id;
      },
      get "aria-describedby"() {
        return (
          cx(
            field()?.error?.id,
            field()?.description?.id,
            props["aria-describedby"],
          ) || undefined
        );
      },
      get "aria-invalid"() {
        return (
          props["aria-invalid"] ??
          (error() ? ("true" as const) : ("false" as const))
        );
      },
      get ref() {
        return ref();
      },
      onFocusOut,
      wrapInstance,
    }),
  );
}

/** Associates a control with its label, descriptions, and validation errors. */
export function FormControl<T extends ValidComponent = TagName>(
  props: FormControlProps<T>,
) {
  return createInstance(TagName, useFormControl(props as FormControlProps));
}

export interface FormControlOptions<
  T extends ValidComponent = TagName,
> extends CollectionItemOptions<T> {
  store?: FormStore;
  /** Field name or nested path from the form store's names object. */
  name: StringLike;
  /** Mark the field touched on blur. Defaults to true. */
  touchOnBlur?: BooleanOrCallback<FocusEvent>;
}

export type FormControlProps<T extends ValidComponent = TagName> = Props<
  T,
  FormControlOptions<T>
>;
