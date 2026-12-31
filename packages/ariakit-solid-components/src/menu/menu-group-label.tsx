import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import type { CompositeGroupLabelOptions } from "../composite/composite-group-label.tsx";
import { useCompositeGroupLabel } from "../composite/composite-group-label.tsx";
import type { MenuStore } from "./menu-store.ts";

const TagName = "div";
type TagName = typeof TagName;

export function useMenuGroupLabel<T extends ValidComponent = TagName>(
  props?: MenuGroupLabelProps<T>,
): Props<T>;
export function useMenuGroupLabel(props: MenuGroupLabelProps = {}) {
  return useCompositeGroupLabel(props);
}

/** Renders a label for the enclosing group of menu items. */
export function MenuGroupLabel<T extends ValidComponent = TagName>(
  props: MenuGroupLabelProps<T>,
) {
  return createInstance(
    TagName,
    useMenuGroupLabel(props as MenuGroupLabelProps),
  );
}

export interface MenuGroupLabelOptions<
  T extends ValidComponent = TagName,
> extends CompositeGroupLabelOptions<T> {
  store?: MenuStore;
}

export type MenuGroupLabelProps<T extends ValidComponent = TagName> = Props<
  T,
  MenuGroupLabelOptions<T>
>;
