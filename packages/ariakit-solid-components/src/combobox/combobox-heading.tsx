import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { usePopoverHeading } from "../popover/popover-heading.tsx";
import type { PopoverHeadingOptions } from "../popover/popover-heading.tsx";
import type { ComboboxStore } from "./combobox-store.ts";
const TagName = "h1";
type TagName = typeof TagName;

export function useComboboxHeading<T extends ValidComponent = TagName>(
  props?: ComboboxHeadingProps<T>,
): Props<T>;
export function useComboboxHeading(props: ComboboxHeadingProps = {}) {
  return usePopoverHeading<TagName>(props);
}

/** Labels the list or popup with a heading. */
export function ComboboxHeading<T extends ValidComponent = TagName>(
  props: ComboboxHeadingProps<T>,
) {
  return createInstance(
    TagName,
    useComboboxHeading(props as ComboboxHeadingProps),
  );
}

export interface ComboboxHeadingOptions<
  T extends ValidComponent = TagName,
> extends PopoverHeadingOptions<T> {
  store?: ComboboxStore;
}
export type ComboboxHeadingProps<T extends ValidComponent = TagName> = Props<
  T,
  ComboboxHeadingOptions<T>
>;
