import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { omit } from "solid-js";
import { useGroup } from "../group/group.tsx";
import type { GroupOptions } from "../group/group.tsx";
import type { FormStore } from "./form-store.ts";

const TagName = "div";
type TagName = typeof TagName;

export function useFormGroup<T extends ValidComponent = TagName>(
  props?: FormGroupProps<T>,
): Props<T>;
export function useFormGroup(props: FormGroupProps = {}) {
  return useGroup<TagName>(omit(props, "store"));
}

/** Groups related form controls. */
export function FormGroup<T extends ValidComponent = TagName>(
  props: FormGroupProps<T>,
) {
  return createInstance(TagName, useFormGroup(props as FormGroupProps));
}

export interface FormGroupOptions<
  T extends ValidComponent = TagName,
> extends GroupOptions<T> {
  store?: FormStore;
}

export type FormGroupProps<T extends ValidComponent = TagName> = Props<
  T,
  FormGroupOptions<T>
>;
