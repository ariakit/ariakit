import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import { usePopoverDismiss } from "../popover/popover-dismiss.tsx";
import type { PopoverDismissOptions } from "../popover/popover-dismiss.tsx";
import { useComboboxScopedContext } from "./combobox-context.tsx";
import type { ComboboxStore } from "./combobox-store.ts";
const TagName = "button";
type TagName = typeof TagName;

export function useComboboxDismiss<T extends ValidComponent = TagName>(
  props?: ComboboxDismissProps<T>,
): Props<T>;
export function useComboboxDismiss(props: ComboboxDismissProps = {}) {
  const context = useComboboxScopedContext();

  return usePopoverDismiss<TagName>(
    merge(props, {
      get store() {
        return props.store ?? context;
      },
    }),
  );
}

/** Renders a button that closes the popup. */
export function ComboboxDismiss<T extends ValidComponent = TagName>(
  props: ComboboxDismissProps<T>,
) {
  return createInstance(
    TagName,
    useComboboxDismiss(props as ComboboxDismissProps),
  );
}

export interface ComboboxDismissOptions<
  T extends ValidComponent = TagName,
> extends PopoverDismissOptions<T> {
  store?: ComboboxStore;
}
export type ComboboxDismissProps<T extends ValidComponent = TagName> = Props<
  T,
  ComboboxDismissOptions<T>
>;
