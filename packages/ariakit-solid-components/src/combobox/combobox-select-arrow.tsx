import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import { usePopoverDisclosureArrow } from "../popover/popover-disclosure-arrow.tsx";
import type { PopoverDisclosureArrowOptions } from "../popover/popover-disclosure-arrow.tsx";
import { useComboboxContext } from "./combobox-context.tsx";
import type { ComboboxStore } from "./combobox-store.ts";
const TagName = "span";
type TagName = typeof TagName;

export function useComboboxSelectArrow<T extends ValidComponent = TagName>(
  props?: ComboboxSelectArrowProps<T>,
): Props<T>;
export function useComboboxSelectArrow(props: ComboboxSelectArrowProps = {}) {
  const context = useComboboxContext();

  return usePopoverDisclosureArrow<TagName>(
    merge(props, {
      get store() {
        return props.store ?? context;
      },
    }),
  );
}

/** Displays an arrow indicating the popup placement. */
export function ComboboxSelectArrow<T extends ValidComponent = TagName>(
  props: ComboboxSelectArrowProps<T>,
) {
  return createInstance(
    TagName,
    useComboboxSelectArrow(props as ComboboxSelectArrowProps),
  );
}

export interface ComboboxSelectArrowOptions<
  T extends ValidComponent = TagName,
> extends PopoverDisclosureArrowOptions<T> {
  store?: ComboboxStore;
}
export type ComboboxSelectArrowProps<T extends ValidComponent = TagName> =
  Props<T, ComboboxSelectArrowOptions<T>>;
