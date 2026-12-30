import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { useCompositeGroupLabel } from "../composite/composite-group-label.tsx";
import type { CompositeGroupLabelOptions } from "../composite/composite-group-label.tsx";
import type { ComboboxStore } from "./combobox-store.ts";
const TagName = "div";
type TagName = typeof TagName;

export function useComboboxGroupLabel<T extends ValidComponent = TagName>(
  props?: ComboboxGroupLabelProps<T>,
): Props<T>;
export function useComboboxGroupLabel(props: ComboboxGroupLabelProps = {}) {
  return useCompositeGroupLabel<TagName>(props);
}

/** Labels a group of combobox items. */
export function ComboboxGroupLabel<T extends ValidComponent = TagName>(
  props: ComboboxGroupLabelProps<T>,
) {
  return createInstance(
    TagName,
    useComboboxGroupLabel(props as ComboboxGroupLabelProps),
  );
}

export interface ComboboxGroupLabelOptions<
  T extends ValidComponent = TagName,
> extends CompositeGroupLabelOptions<T> {
  store?: ComboboxStore;
}
export type ComboboxGroupLabelProps<T extends ValidComponent = TagName> = Props<
  T,
  ComboboxGroupLabelOptions<T>
>;
