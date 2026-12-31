import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge, omit, useContext } from "solid-js";
import type { CheckboxCheckOptions } from "../checkbox/checkbox-check.tsx";
import { useCheckboxCheck } from "../checkbox/checkbox-check.tsx";
import { MenuItemCheckedContext } from "./menu-context.tsx";
import type { MenuStore } from "./menu-store.ts";

const TagName = "span";
type TagName = typeof TagName;

export function useMenuItemCheck<T extends ValidComponent = TagName>(
  props?: MenuItemCheckProps<T>,
): Props<T>;
export function useMenuItemCheck(props: MenuItemCheckProps = {}) {
  const checked = useContext(MenuItemCheckedContext);

  return useCheckboxCheck(
    merge(omit(props, "store"), {
      get checked() {
        return props.checked ?? checked?.();
      },
    }),
  );
}

/** Renders a checkmark or custom content when the enclosing item is checked. */
export function MenuItemCheck<T extends ValidComponent = TagName>(
  props: MenuItemCheckProps<T>,
) {
  return createInstance(TagName, useMenuItemCheck(props as MenuItemCheckProps));
}

export interface MenuItemCheckOptions<
  T extends ValidComponent = TagName,
> extends Omit<CheckboxCheckOptions<T>, "store"> {
  store?: MenuStore;
}
export type MenuItemCheckProps<T extends ValidComponent = TagName> = Props<
  T,
  MenuItemCheckOptions<T>
>;
