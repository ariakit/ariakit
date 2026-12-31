import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import {
  createRenderEffect,
  createUniqueId,
  merge,
  useContext,
} from "solid-js";
import type { PopoverHeadingOptions } from "../popover/popover-heading.tsx";
import { usePopoverHeading } from "../popover/popover-heading.tsx";
import { SelectHeadingContext } from "./select-context.tsx";
import type { SelectStore } from "./select-store.ts";

const TagName = "h1";
type TagName = typeof TagName;

export function useSelectHeading<T extends ValidComponent = TagName>(
  props?: SelectHeadingProps<T>,
): Props<T>;
export function useSelectHeading(props: SelectHeadingProps = {}) {
  const heading = useContext(SelectHeadingContext);
  const fallback = createUniqueId();
  const id = () => props.id || fallback;
  if (heading) {
    createRenderEffect(id, heading[1]);
  }

  return usePopoverHeading(
    merge(props, {
      get id() {
        return id();
      },
    }),
  );
}

/** Labels the enclosing select list or popover. */
export function SelectHeading<T extends ValidComponent = TagName>(
  props: SelectHeadingProps<T>,
) {
  return createInstance(TagName, useSelectHeading(props as SelectHeadingProps));
}

export interface SelectHeadingOptions<
  T extends ValidComponent = TagName,
> extends PopoverHeadingOptions<T> {
  store?: SelectStore;
}

export type SelectHeadingProps<T extends ValidComponent = TagName> = Props<
  T,
  SelectHeadingOptions<T>
>;
