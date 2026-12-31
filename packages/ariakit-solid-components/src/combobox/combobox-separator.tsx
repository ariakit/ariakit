import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import { useCompositeSeparator } from "../composite/composite-separator.tsx";
import type { CompositeSeparatorOptions } from "../composite/composite-separator.tsx";
import {
  useComboboxScopedContext,
  useComboboxStoreSource,
} from "./combobox-context.tsx";
import type { ComboboxStore } from "./combobox-store.ts";
const TagName = "hr";
type TagName = typeof TagName;

export function useComboboxSeparator<T extends ValidComponent = TagName>(
  props?: ComboboxSeparatorProps<T>,
): Props<T>;
export function useComboboxSeparator(props: ComboboxSeparatorProps = {}) {
  const context = useComboboxScopedContext();
  const store = useComboboxStoreSource(props, "ComboboxSeparator", context);

  return useCompositeSeparator<TagName>(
    merge(props, {
      get store() {
        return store();
      },
    }),
  );
}

/** Separates groups of combobox items. */
export function ComboboxSeparator<T extends ValidComponent = TagName>(
  props: ComboboxSeparatorProps<T>,
) {
  return createInstance(
    TagName,
    useComboboxSeparator(props as ComboboxSeparatorProps),
  );
}

export interface ComboboxSeparatorOptions<
  T extends ValidComponent = TagName,
> extends CompositeSeparatorOptions<T> {
  store?: ComboboxStore;
}
export type ComboboxSeparatorProps<T extends ValidComponent = TagName> = Props<
  T,
  ComboboxSeparatorOptions<T>
>;
