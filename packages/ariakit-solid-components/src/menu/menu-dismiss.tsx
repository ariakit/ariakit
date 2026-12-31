import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import type { HovercardDismissOptions } from "../hovercard/hovercard-dismiss.tsx";
import { useHovercardDismiss } from "../hovercard/hovercard-dismiss.tsx";
import { useMenuScopedContext } from "./menu-context.tsx";
import type { MenuStore } from "./menu-store.ts";

const TagName = "button";
type TagName = typeof TagName;

export function useMenuDismiss<T extends ValidComponent = TagName>(
  props?: MenuDismissProps<T>,
): Props<T>;
export function useMenuDismiss(props: MenuDismissProps = {}) {
  const context = useMenuScopedContext();

  return useHovercardDismiss(
    merge(props, {
      get store() {
        return props.store ?? context;
      },
    }),
  );
}

/** Renders a button that dismisses the enclosing menu. */
export function MenuDismiss<T extends ValidComponent = TagName>(
  props: MenuDismissProps<T>,
) {
  return createInstance(TagName, useMenuDismiss(props as MenuDismissProps));
}

export interface MenuDismissOptions<
  T extends ValidComponent = TagName,
> extends HovercardDismissOptions<T> {
  store?: MenuStore;
}

export type MenuDismissProps<T extends ValidComponent = TagName> = Props<
  T,
  MenuDismissOptions<T>
>;
