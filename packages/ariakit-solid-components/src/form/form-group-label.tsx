import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { omit } from "solid-js";
import { useGroupLabel } from "../group/group-label.tsx";
import type { GroupLabelOptions } from "../group/group-label.tsx";
import type { FormStore } from "./form-store.ts";

const TagName = "div";
type TagName = typeof TagName;

export function useFormGroupLabel<T extends ValidComponent = TagName>(
  props?: FormGroupLabelProps<T>,
): Props<T>;
export function useFormGroupLabel(props: FormGroupLabelProps = {}) {
  return useGroupLabel<TagName>(omit(props, "store"));
}

/** Names the nearest form group. */
export function FormGroupLabel<T extends ValidComponent = TagName>(
  props: FormGroupLabelProps<T>,
) {
  return createInstance(
    TagName,
    useFormGroupLabel(props as FormGroupLabelProps),
  );
}

export interface FormGroupLabelOptions<
  T extends ValidComponent = TagName,
> extends GroupLabelOptions<T> {
  store?: FormStore;
}

export type FormGroupLabelProps<T extends ValidComponent = TagName> = Props<
  T,
  FormGroupLabelOptions<T>
>;
