import type { StringLike } from "@ariakit/components/form/types";
import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge, omit } from "solid-js";
import { useCollectionItem } from "../collection/collection-item.tsx";
import type { CollectionItemOptions } from "../collection/collection-item.tsx";
import { useFormItem } from "./form-context.tsx";
import type { FormStore } from "./form-store.ts";

const TagName = "div";
type TagName = typeof TagName;

export function useFormDescription<T extends ValidComponent = TagName>(
  props: FormDescriptionProps<T>,
): Props<T>;
export function useFormDescription(props: FormDescriptionProps) {
  const { itemProps } = useFormItem(props, "FormDescription", "description");
  return useCollectionItem<TagName>(
    merge(omit(props, "store", "name"), itemProps),
  );
}

/** Describes a field through aria-describedby. */
export function FormDescription<T extends ValidComponent = TagName>(
  props: FormDescriptionProps<T>,
) {
  return createInstance(
    TagName,
    useFormDescription(props as FormDescriptionProps),
  );
}

export interface FormDescriptionOptions<
  T extends ValidComponent = TagName,
> extends CollectionItemOptions<T> {
  store?: FormStore;
  name: StringLike;
}

export type FormDescriptionProps<T extends ValidComponent = TagName> = Props<
  T,
  FormDescriptionOptions<T>
>;
