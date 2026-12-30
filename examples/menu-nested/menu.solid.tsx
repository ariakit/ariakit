import * as Ariakit from "@ariakit/solid";
import type { JSX } from "@solidjs/web";
import { clsx } from "clsx";
import { omit } from "solid-js";

export function MenuItem(props: Ariakit.MenuItemProps) {
  return <Ariakit.MenuItem {...props} class={clsx("menu-item", props.class)} />;
}

export interface MenuProps extends Ariakit.MenuButtonProps<"div"> {
  label: JSX.Element;
}

export function Menu(props: MenuProps) {
  const menu = Ariakit.createMenuStore();
  const button = omit(props, "label", "children");
  return (
    <Ariakit.MenuProvider store={menu}>
      <Ariakit.MenuButton<"div">
        {...button}
        class={clsx(!menu.parent && "button", props.class)}
        render={
          menu.parent
            ? (attrs) => <MenuItem {...attrs} render={props.render} />
            : props.render
        }
      >
        <span class="label">{props.label}</span>
        <Ariakit.MenuButtonArrow />
      </Ariakit.MenuButton>
      <Ariakit.Menu gutter={8} shift={menu.parent ? -9 : 0} class="menu">
        {props.children}
      </Ariakit.Menu>
    </Ariakit.MenuProvider>
  );
}
