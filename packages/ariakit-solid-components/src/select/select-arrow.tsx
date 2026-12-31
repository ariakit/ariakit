import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import type { PopoverDisclosureArrowOptions } from "../popover/popover-disclosure-arrow.tsx";
import { usePopoverDisclosureArrow } from "../popover/popover-disclosure-arrow.tsx";
import { useSelectContext } from "./select-context.tsx";
import type { SelectStore } from "./select-store.ts";

const TagName = "span";
type TagName = typeof TagName;

export function useSelectArrow<T extends ValidComponent = TagName>(
  props?: SelectArrowProps<T>,
): Props<T>;
export function useSelectArrow(props: SelectArrowProps = {}) {
  const context = useSelectContext();

  return usePopoverDisclosureArrow<TagName>(
    merge(props, {
      get store() {
        return props.store ?? context;
      },
    }),
  );
}

/** Shows the direction of the select popup. */
export function SelectArrow<T extends ValidComponent = TagName>(
  props: SelectArrowProps<T>,
) {
  return createInstance(TagName, useSelectArrow(props as SelectArrowProps));
}

export interface SelectArrowOptions<
  T extends ValidComponent = TagName,
> extends PopoverDisclosureArrowOptions<T> {
  store?: SelectStore;
}

export type SelectArrowProps<T extends ValidComponent = TagName> = Props<
  T,
  SelectArrowOptions<T>
>;
