import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import type { CompositeGroupOptions } from "../composite/composite-group.tsx";
import { useCompositeGroup } from "../composite/composite-group.tsx";
import type { SelectStore } from "./select-store.ts";

const TagName = "div";
type TagName = typeof TagName;

export function useSelectGroup<T extends ValidComponent = TagName>(
  props?: SelectGroupProps<T>,
): Props<T>;
export function useSelectGroup(props: SelectGroupProps = {}) {
  return useCompositeGroup<TagName>(props);
}

/** Groups related select items. */
export function SelectGroup<T extends ValidComponent = TagName>(
  props: SelectGroupProps<T>,
) {
  return createInstance(TagName, useSelectGroup(props as SelectGroupProps));
}

export interface SelectGroupOptions<
  T extends ValidComponent = TagName,
> extends CompositeGroupOptions<T> {
  store?: SelectStore;
}

export type SelectGroupProps<T extends ValidComponent = TagName> = Props<
  T,
  SelectGroupOptions<T>
>;
