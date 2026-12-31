import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import type { PopoverAnchorOptions } from "../popover/popover-anchor.tsx";
import { usePopoverAnchor } from "../popover/popover-anchor.tsx";
import { useMenuProviderContext } from "./menu-context.tsx";
import type { MenuStore } from "./menu-store.ts";

const TagName = "div";
type TagName = typeof TagName;

export function useMenuAnchor<T extends ValidComponent = TagName>(
  props?: MenuAnchorProps<T>,
): Props<T>;
export function useMenuAnchor(props: MenuAnchorProps = {}) {
  const context = useMenuProviderContext();

  return usePopoverAnchor(
    merge(props, {
      get store() {
        return props.store ?? context;
      },
    }),
  );
}

/** Renders an optional positioning anchor separate from the menu button. */
export function MenuAnchor<T extends ValidComponent = TagName>(
  props: MenuAnchorProps<T>,
) {
  return createInstance(TagName, useMenuAnchor(props as MenuAnchorProps));
}

export interface MenuAnchorOptions<
  T extends ValidComponent = TagName,
> extends PopoverAnchorOptions<T> {
  store?: MenuStore;
}

export type MenuAnchorProps<T extends ValidComponent = TagName> = Props<
  T,
  MenuAnchorOptions<T>
>;
