import type { StringLike } from "@ariakit/components/form/types";
import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge, omit } from "solid-js";
import { useCollectionItem } from "../collection/collection-item.tsx";
import type { CollectionItemOptions } from "../collection/collection-item.tsx";
import { useFieldError } from "./__field-state.ts";
import { useFormItem } from "./form-context.tsx";
import type { FormStore } from "./form-store.ts";

const TagName = "div";
type TagName = typeof TagName;

export function useFormError<T extends ValidComponent = TagName>(
  props: FormErrorProps<T>,
): Props<T>;
export function useFormError(props: FormErrorProps) {
  const { store, name, itemProps } = useFormItem(props, "FormError", "error");
  const error = useFieldError(store, name);

  return useCollectionItem<TagName>(
    merge(omit(props, "store", "name"), itemProps, {
      get role() {
        return props.role ?? "alert";
      },
      get children() {
        return "children" in props ? props.children : error();
      },
    }),
  );
}

/** Announces the error for a touched field. */
export function FormError<T extends ValidComponent = TagName>(
  props: FormErrorProps<T>,
) {
  return createInstance(TagName, useFormError(props as FormErrorProps));
}

export interface FormErrorOptions<
  T extends ValidComponent = TagName,
> extends CollectionItemOptions<T> {
  store?: FormStore;
  name: StringLike;
}

export type FormErrorProps<T extends ValidComponent = TagName> = Props<
  T,
  FormErrorOptions<T>
>;
