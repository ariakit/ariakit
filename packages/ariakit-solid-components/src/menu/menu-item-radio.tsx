import { useStoreState } from "@ariakit/solid-store";
import { callEvent, createInstance } from "@ariakit/solid-utils";
import type { Props, WrapInstance } from "@ariakit/solid-utils";
import { invariant } from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { createMemo, createEffect, merge, omit, untrack } from "solid-js";
import type { RadioOptions } from "../radio/radio.tsx";
import { useRadio } from "../radio/radio.tsx";
import {
  MenuItemCheckedContext,
  useMenuScopedContext,
} from "./menu-context.tsx";
import type { MenuItemOptions } from "./menu-item.tsx";
import { useMenuItem } from "./menu-item.tsx";
import type { MenuStore, MenuStoreValues } from "./menu-store.ts";

const TagName = "div";
type TagName = typeof TagName;

function nextValue(
  previous: MenuStoreValues[string],
  value: string | number,
  checked?: boolean,
) {
  if (checked === undefined) {
    return previous;
  }
  if (checked) {
    return value;
  }

  return previous === value ? false : previous;
}

/** Returns props for a radio item in a named menu group. */
export function useMenuItemRadio<T extends ValidComponent = TagName>(
  props: MenuItemRadioProps<T>,
): Props<T>;
export function useMenuItemRadio(props: MenuItemRadioProps) {
  const context = useMenuScopedContext();
  const store = createMemo(() => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "MenuItemRadio must be wrapped in a MenuList or Menu component.",
    );

    return store;
  });

  const defaultChecked = untrack(() => props.defaultChecked);
  const field = createMemo(() => ({
    store: store(),
    name: props.name,
    value: props.value,
  }));

  createEffect(field, ({ store, name, value }) => {
    store.setValue(name, (prev = false) =>
      nextValue(prev, value, defaultChecked),
    );
  });

  createEffect(
    () => ({ ...field(), checked: props.checked }),
    ({ store, name, value, checked }) => {
      if (checked === undefined) return;
      store.setValue(name, (prev) => nextValue(prev, value, checked));
    },
  );

  const checked = useStoreState(
    store,
    ["values"],
    ({ values }) => values[props.name] === props.value,
  );

  const onChange: JSX.ChangeEventHandler<HTMLInputElement, Event> = (event) => {
    callEvent(props.onChange, event);
    if (event.defaultPrevented) return;
    store().setValue(props.name, (prev) =>
      nextValue(prev, props.value, props.checked ?? true),
    );
  };

  const wrapInstance: WrapInstance = (render) => (
    <MenuItemCheckedContext value={checked}>
      {props.wrapInstance ? props.wrapInstance(render) : render()}
    </MenuItemCheckedContext>
  );

  // Only the menu item registers, so a hidden list never contributes a radio.
  const radio = useRadio<TagName>(
    merge(omit(props, "store", "hideOnClick", "defaultChecked"), {
      get role() {
        return props.role ?? "menuitemradio";
      },
      get checked() {
        return checked();
      },
      shouldRegisterItem: false,
      onChange,
      wrapInstance,
    }),
  );

  return useMenuItem(
    merge(radio, {
      get store() {
        return store();
      },
      get hideOnClick() {
        return props.hideOnClick ?? false;
      },
      get focusable() {
        return props.focusable;
      },
      get accessibleWhenDisabled() {
        return props.accessibleWhenDisabled;
      },
      get getItem() {
        return props.getItem;
      },
      get typeaheadText() {
        return props.typeaheadText;
      },
      get shouldRegisterItem() {
        return props.shouldRegisterItem;
      },
    }),
  );
}

/** Renders an exclusive choice. It keeps the menu open by default. */
export function MenuItemRadio<T extends ValidComponent = TagName>(
  props: MenuItemRadioProps<T>,
) {
  return createInstance(TagName, useMenuItemRadio(props as MenuItemRadioProps));
}

export interface MenuItemRadioOptions<T extends ValidComponent = TagName>
  extends MenuItemOptions<T>, Omit<RadioOptions<T>, "store"> {
  store?: MenuStore;
  name: string;
  defaultChecked?: boolean;
}
export type MenuItemRadioProps<T extends ValidComponent = TagName> = Props<
  T,
  MenuItemRadioOptions<T>
>;
