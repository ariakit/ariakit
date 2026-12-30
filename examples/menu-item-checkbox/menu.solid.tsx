import * as Ariakit from "@ariakit/solid";
import type { JSX } from "@solidjs/web";
import { clsx } from "clsx";
import { omit } from "solid-js";

interface MenuProps<T extends Ariakit.MenuStoreState["values"]>
  extends Ariakit.MenuButtonProps {
  label: JSX.Element;
  values?: T;
  onValuesChange?: Ariakit.MenuStoreProps<T>["setValues"];
  defaultValues?: T;
}

export function Menu<T extends Ariakit.MenuStoreState["values"]>(
  props: MenuProps<T>,
) {
  const button = omit(
    props,
    "label",
    "values",
    "onValuesChange",
    "defaultValues",
    "children",
  );
  return (
    <Ariakit.MenuProvider
      values={props.values}
      setValues={props.onValuesChange}
      defaultValues={props.defaultValues}
    >
      <Ariakit.MenuButton {...button} class={clsx("button", props.class)}>
        {props.label}
        <Ariakit.MenuButtonArrow />
      </Ariakit.MenuButton>
      <Ariakit.Menu class="menu">
        <Ariakit.MenuArrow />
        {props.children}
      </Ariakit.Menu>
    </Ariakit.MenuProvider>
  );
}

export function MenuItemCheckbox(props: Ariakit.MenuItemCheckboxProps) {
  return (
    <Ariakit.MenuItemCheckbox {...props} class={clsx("menu-item", props.class)}>
      <Ariakit.MenuItemCheck /> {props.children}
    </Ariakit.MenuItemCheckbox>
  );
}
