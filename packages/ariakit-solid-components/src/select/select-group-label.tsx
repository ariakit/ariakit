import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import type { CompositeGroupLabelOptions } from "../composite/composite-group-label.tsx";
import { useCompositeGroupLabel } from "../composite/composite-group-label.tsx";
import type { SelectStore } from "./select-store.ts";

const TagName = "div";
type TagName = typeof TagName;

export function useSelectGroupLabel<T extends ValidComponent = TagName>(
  props?: SelectGroupLabelProps<T>,
): Props<T>;
export function useSelectGroupLabel(props: SelectGroupLabelProps = {}) {
  return useCompositeGroupLabel<TagName>(props);
}

/** Labels the enclosing group of select items. */
export function SelectGroupLabel<T extends ValidComponent = TagName>(
  props: SelectGroupLabelProps<T>,
) {
  return createInstance(
    TagName,
    useSelectGroupLabel(props as SelectGroupLabelProps),
  );
}

export interface SelectGroupLabelOptions<
  T extends ValidComponent = TagName,
> extends CompositeGroupLabelOptions<T> {
  store?: SelectStore;
}

export type SelectGroupLabelProps<T extends ValidComponent = TagName> = Props<
  T,
  SelectGroupLabelOptions<T>
>;
