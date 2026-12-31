import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import type { PopoverArrowOptions } from "../popover/popover-arrow.tsx";
import { usePopoverArrow } from "../popover/popover-arrow.tsx";
import { useMenuContext } from "./menu-context.tsx";
import type { MenuStore } from "./menu-store.ts";

const TagName = "div";
type TagName = typeof TagName;

export function useMenuArrow<T extends ValidComponent = TagName>(
  props?: MenuArrowProps<T>,
): Props<T>;
export function useMenuArrow(props: MenuArrowProps = {}) {
  const context = useMenuContext();

  return usePopoverArrow(
    merge(props, {
      get store() {
        return props.store ?? context;
      },
    }),
  );
}

/** Renders an arrow pointing to the menu anchor. */
export function MenuArrow<T extends ValidComponent = TagName>(
  props: MenuArrowProps<T>,
) {
  return createInstance(TagName, useMenuArrow(props as MenuArrowProps));
}

export interface MenuArrowOptions<
  T extends ValidComponent = TagName,
> extends PopoverArrowOptions<T> {
  store?: MenuStore;
}

export type MenuArrowProps<T extends ValidComponent = TagName> = Props<
  T,
  MenuArrowOptions<T>
>;
