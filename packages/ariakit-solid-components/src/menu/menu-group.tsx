import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import type { CompositeGroupOptions } from "../composite/composite-group.tsx";
import { useCompositeGroup } from "../composite/composite-group.tsx";
import type { MenuStore } from "./menu-store.ts";

const TagName = "div";
type TagName = typeof TagName;

export function useMenuGroup<T extends ValidComponent = TagName>(
  props?: MenuGroupProps<T>,
): Props<T>;
export function useMenuGroup(props: MenuGroupProps = {}) {
  return useCompositeGroup(props);
}

/** Renders a group of related menu items. */
export function MenuGroup<T extends ValidComponent = TagName>(
  props: MenuGroupProps<T>,
) {
  return createInstance(TagName, useMenuGroup(props as MenuGroupProps));
}

export interface MenuGroupOptions<
  T extends ValidComponent = TagName,
> extends CompositeGroupOptions<T> {
  store?: MenuStore;
}

export type MenuGroupProps<T extends ValidComponent = TagName> = Props<
  T,
  MenuGroupOptions<T>
>;
