import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import type { CompositeSeparatorOptions } from "../composite/composite-separator.tsx";
import { useCompositeSeparator } from "../composite/composite-separator.tsx";
import { useMenuContext } from "./menu-context.tsx";
import type { MenuStore } from "./menu-store.ts";

const TagName = "hr";
type TagName = typeof TagName;

export function useMenuSeparator<T extends ValidComponent = TagName>(
  props?: MenuSeparatorProps<T>,
): Props<T>;
export function useMenuSeparator(props: MenuSeparatorProps = {}) {
  const context = useMenuContext();

  return useCompositeSeparator(
    merge(props, {
      get store() {
        return props.store ?? context;
      },
    }),
  );
}

/** Renders a divider perpendicular to the menu orientation. */
export function MenuSeparator<T extends ValidComponent = TagName>(
  props: MenuSeparatorProps<T>,
) {
  return createInstance(TagName, useMenuSeparator(props as MenuSeparatorProps));
}

export interface MenuSeparatorOptions<
  T extends ValidComponent = TagName,
> extends CompositeSeparatorOptions<T> {
  store?: MenuStore;
}

export type MenuSeparatorProps<T extends ValidComponent = TagName> = Props<
  T,
  MenuSeparatorOptions<T>
>;
