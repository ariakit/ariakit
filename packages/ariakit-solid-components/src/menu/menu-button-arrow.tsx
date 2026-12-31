import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import type { PopoverDisclosureArrowOptions } from "../popover/popover-disclosure-arrow.tsx";
import { usePopoverDisclosureArrow } from "../popover/popover-disclosure-arrow.tsx";
import { useMenuContext } from "./menu-context.tsx";
import type { MenuStore } from "./menu-store.ts";

const TagName = "span";
type TagName = typeof TagName;

export function useMenuButtonArrow<T extends ValidComponent = TagName>(
  props?: MenuButtonArrowProps<T>,
): Props<T>;
export function useMenuButtonArrow(props: MenuButtonArrowProps = {}) {
  const context = useMenuContext();

  return usePopoverDisclosureArrow(
    merge(props, {
      get store() {
        return props.store ?? context;
      },
    }),
  );
}

/** Renders an arrow indicating the direction the menu opens. */
export function MenuButtonArrow<T extends ValidComponent = TagName>(
  props: MenuButtonArrowProps<T>,
) {
  return createInstance(
    TagName,
    useMenuButtonArrow(props as MenuButtonArrowProps),
  );
}

export interface MenuButtonArrowOptions<
  T extends ValidComponent = TagName,
> extends PopoverDisclosureArrowOptions<T> {
  store?: MenuStore;
}

export type MenuButtonArrowProps<T extends ValidComponent = TagName> = Props<
  T,
  MenuButtonArrowOptions<T>
>;
