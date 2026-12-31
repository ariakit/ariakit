import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import type { PopoverDismissOptions } from "../popover/popover-dismiss.tsx";
import { usePopoverDismiss } from "../popover/popover-dismiss.tsx";
import { useSelectScopedContext } from "./select-context.tsx";
import type { SelectStore } from "./select-store.ts";

const TagName = "button";
type TagName = typeof TagName;

export function useSelectDismiss<T extends ValidComponent = TagName>(
  props?: SelectDismissProps<T>,
): Props<T>;
export function useSelectDismiss(props: SelectDismissProps = {}) {
  const context = useSelectScopedContext();

  return usePopoverDismiss<TagName>(
    merge(props, {
      get store() {
        return props.store ?? context;
      },
    }),
  );
}

/** Renders a button that dismisses the select popup. */
export function SelectDismiss<T extends ValidComponent = TagName>(
  props: SelectDismissProps<T>,
) {
  return createInstance(TagName, useSelectDismiss(props as SelectDismissProps));
}

export interface SelectDismissOptions<
  T extends ValidComponent = TagName,
> extends PopoverDismissOptions<T> {
  store?: SelectStore;
}

export type SelectDismissProps<T extends ValidComponent = TagName> = Props<
  T,
  SelectDismissOptions<T>
>;
