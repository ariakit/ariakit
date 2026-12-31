import { useStoreState } from "@ariakit/solid-store";
import { callEvent, createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import { invariant } from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { createMemo, createEffect, merge, omit, untrack } from "solid-js";
import { createCheckboxStore } from "../checkbox/checkbox-store.ts";
import type { CheckboxOptions } from "../checkbox/checkbox.tsx";
import { useCheckbox } from "../checkbox/checkbox.tsx";
import { useMenuScopedContext } from "./menu-context.tsx";
import type { MenuItemOptions } from "./menu-item.tsx";
import { useMenuItem } from "./menu-item.tsx";
import type { MenuStore, MenuStoreValues } from "./menu-store.ts";

const TagName = "div";
type TagName = typeof TagName;
type Value = MenuStoreValues[string];

function nextValue(
  previous: Value | undefined,
  value: string | number | undefined,
  checked: boolean,
) {
  if (value == null) {
    return Array.isArray(previous) ? previous : checked;
  }

  const current = previous ?? [];
  if (!Array.isArray(current)) {
    if (checked) {
      return value;
    }
    return current === value ? false : current;
  }
  if (checked) {
    return current.includes(value) ? current : [...current, value];
  }

  return current.filter((item) => item !== value);
}

/** Returns props for a checkbox bound to a named menu value. */
export function useMenuItemCheckbox<T extends ValidComponent = TagName>(
  props: MenuItemCheckboxProps<T>,
): Props<T>;
export function useMenuItemCheckbox(props: MenuItemCheckboxProps) {
  const context = useMenuScopedContext();
  const store = createMemo(() => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "MenuItemCheckbox must be wrapped in a MenuList or Menu component.",
    );

    return store;
  });

  const defaultChecked = untrack(() => props.defaultChecked);
  const value = () =>
    typeof props.value === "object" ? props.value.toString() : props.value;

  const field = createMemo(() => ({
    store: store(),
    name: props.name,
    value: value(),
  }));

  createEffect(field, ({ store, name, value }) => {
    store.setValue(name, (prev = value == null ? false : []) =>
      defaultChecked ? nextValue(prev, value, true) : prev,
    );
  });

  createEffect(
    () => ({ ...field(), checked: props.checked }),
    ({ store, name, value, checked }) => {
      if (checked === undefined) return;
      store.setValue(name, (prev) => nextValue(prev, value, checked));
    },
  );

  const checked = useStoreState(store, ["values"], ({ values }) => {
    if (props.checked !== undefined) {
      return props.checked;
    }

    const current = values[props.name];
    const item = value();
    if (item == null) {
      return current === true;
    }

    return Array.isArray(current) ? current.includes(item) : current === item;
  });

  const onChange: JSX.ChangeEventHandler<HTMLInputElement, Event> = (event) => {
    const next = event.currentTarget.checked;
    callEvent(props.onChange, event);
    if (event.defaultPrevented) return;
    store().setValue(props.name, (prev) =>
      nextValue(prev, value(), props.checked ?? next),
    );
  };

  // Isolate the checkbox from any CheckboxProvider outside the menu.
  const checkbox = useCheckbox<TagName>(
    merge(omit(props, "hideOnClick"), {
      store: createCheckboxStore(),
      get role() {
        return props.role ?? "menuitemcheckbox";
      },
      get checked() {
        return checked();
      },
      onChange,
    }),
  );

  return useMenuItem(
    merge(checkbox, {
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
    }),
  );
}

/** Renders a boolean or group checkbox. It keeps the menu open by default. */
export function MenuItemCheckbox<T extends ValidComponent = TagName>(
  props: MenuItemCheckboxProps<T>,
) {
  return createInstance(
    TagName,
    useMenuItemCheckbox(props as MenuItemCheckboxProps),
  );
}

export interface MenuItemCheckboxOptions<T extends ValidComponent = TagName>
  extends MenuItemOptions<T>, Omit<CheckboxOptions<T>, "store"> {
  store?: MenuStore;
  name: string;
  checked?: boolean;
  defaultChecked?: boolean;
}
export type MenuItemCheckboxProps<T extends ValidComponent = TagName> = Props<
  T,
  MenuItemCheckboxOptions<T>
>;
