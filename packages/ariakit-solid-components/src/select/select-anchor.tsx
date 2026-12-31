import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import type { PopoverAnchorOptions } from "../popover/popover-anchor.tsx";
import { usePopoverAnchor } from "../popover/popover-anchor.tsx";
import { useSelectProviderContext } from "./select-context.tsx";
import type { SelectStore } from "./select-store.ts";

const TagName = "div";
type TagName = typeof TagName;

export function useSelectAnchor<T extends ValidComponent = TagName>(
  props?: SelectAnchorProps<T>,
): Props<T>;
export function useSelectAnchor(props: SelectAnchorProps = {}) {
  const context = useSelectProviderContext();

  return usePopoverAnchor<TagName>(
    merge(props, {
      get store() {
        return props.store ?? context;
      },
    }),
  );
}

/** Positions the popup relative to a custom anchor. */
export function SelectAnchor<T extends ValidComponent = TagName>(
  props: SelectAnchorProps<T>,
) {
  return createInstance(TagName, useSelectAnchor(props as SelectAnchorProps));
}

export interface SelectAnchorOptions<
  T extends ValidComponent = TagName,
> extends PopoverAnchorOptions<T> {
  store?: SelectStore;
}

export type SelectAnchorProps<T extends ValidComponent = TagName> = Props<
  T,
  SelectAnchorOptions<T>
>;
