import * as Ariakit from "@ariakit/solid";
import { cx } from "clava";

export { MenuProvider } from "@ariakit/solid";

export function Menu(props: Ariakit.MenuProps) {
  const menu = Ariakit.useMenuContext();
  return (
    <Ariakit.Menu
      portal
      fitViewport
      unmountOnHide
      overlap={!!menu?.parent}
      gutter={menu?.parent ? 12 : 4}
      shift={menu?.parent ? -9 : -2}
      flip={menu?.parent ? true : "bottom-end"}
      {...props}
      class={cx("menu", props.class)}
    />
  );
}

export function MenuButton(props: Ariakit.MenuButtonProps<"div">) {
  const menu = Ariakit.useMenuContext();
  return (
    <Ariakit.MenuButton<"div"> {...props}>
      <span class="label">{props.children}</span>
      {!!menu?.parent && <Ariakit.MenuButtonArrow />}
    </Ariakit.MenuButton>
  );
}

export function MenuItem(props: Ariakit.MenuItemProps) {
  return <Ariakit.MenuItem {...props} class={cx("menu-item", props.class)} />;
}

export function MenuSeparator(props: Ariakit.MenuSeparatorProps) {
  return (
    <Ariakit.MenuSeparator {...props} class={cx("separator", props.class)} />
  );
}
