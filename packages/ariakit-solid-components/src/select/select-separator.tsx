import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import type { CompositeSeparatorOptions } from "../composite/composite-separator.tsx";
import { useCompositeSeparator } from "../composite/composite-separator.tsx";
import { useSelectContext } from "./select-context.tsx";
import type { SelectStore } from "./select-store.ts";

const TagName = "hr";
type TagName = typeof TagName;

export function useSelectSeparator<T extends ValidComponent = TagName>(
  props?: SelectSeparatorProps<T>,
): Props<T>;
export function useSelectSeparator(props: SelectSeparatorProps = {}) {
  const context = useSelectContext();

  return useCompositeSeparator<TagName>(
    merge(props, {
      get store() {
        return props.store ?? context;
      },
    }),
  );
}

/** Separates select items along the list's orientation. */
export function SelectSeparator<T extends ValidComponent = TagName>(
  props: SelectSeparatorProps<T>,
) {
  return createInstance(
    TagName,
    useSelectSeparator(props as SelectSeparatorProps),
  );
}

export interface SelectSeparatorOptions<
  T extends ValidComponent = TagName,
> extends CompositeSeparatorOptions<T> {
  store?: SelectStore;
}

export type SelectSeparatorProps<T extends ValidComponent = TagName> = Props<
  T,
  SelectSeparatorOptions<T>
>;
