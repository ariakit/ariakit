/**
 * @license
 * This file is part of Ariakit Plus. For the full license, see
 * https://ariakit.com/plus/license
 */
import * as Ariakit from "@ariakit/solid";
import { clsx } from "clsx";
import {
  createContext,
  createRenderEffect,
  createSignal,
  createUniqueId,
  omit,
  Show,
  useContext,
} from "solid-js";

const SetActiveMenu = createContext<(menu: MenuProps) => void>(() => {});

export type MenubarProps = Ariakit.MenubarProps;

export function Menubar(props: MenubarProps) {
  const [activeMenu, setActiveMenu] = createSignal<MenuProps>();
  return (
    <Ariakit.Menubar {...props} class={clsx("menubar", props.class)}>
      <SetActiveMenu value={setActiveMenu}>
        <Ariakit.MenuProvider
          placement={activeMenu()?.placement ?? "bottom"}
          showTimeout={100}
          hideTimeout={250}
        >
          {props.children}
          <Ariakit.Menu
            // This menu component is shared across all menus in the menubar.
            // This enables us to animate the menu position when the user hovers
            // over a menu item.
            portal
            shift={activeMenu()?.shift ?? 0}
            tabindex={-1}
            unmountOnHide
            class={clsx("menu", props.class)}
            // The menu position styles are applied to the menu wrapper, so we
            // need to add a class name to the wrapper for animation.
            wrapperProps={{ class: "menu-wrapper" }}
          >
            <Ariakit.MenuArrow class="menu-arrow" />
            {/* Render the active items here so Solid delegates their keyboard
                  events to the shared menu, including after it remounts. */}
            <Show keyed when={activeMenu()}>
              {(menu) => <div class="menu-contents">{menu.children}</div>}
            </Show>
          </Ariakit.Menu>
        </Ariakit.MenuProvider>
      </SetActiveMenu>
    </Ariakit.Menubar>
  );
}

export interface MenuProps extends Ariakit.MenuItemProps<"a"> {
  label: string;
  placement?: Ariakit.MenuStoreProps["placement"];
  shift?: number;
  href?: string;
}

export function Menu(props: MenuProps) {
  const rest = omit(props, "shift", "placement", "label", "href", "children");
  // Read children lazily inside the shared menu.
  const hasMenu = "children" in props;
  const [menuButton, setMenuButton] = createSignal<HTMLElement>();
  const setActiveMenu = useContext(SetActiveMenu);
  const context = Ariakit.useMenuContext();
  const menu = Ariakit.createMenuStore({ store: context });
  // The shared menu belongs to the button that currently anchors it.
  const open = Ariakit.useStoreState(
    menu,
    (state) => state.mounted && state.anchorElement === menuButton(),
  );

  createRenderEffect(open, (isOpen) => {
    if (isOpen) setActiveMenu(props);
  });

  function item(button: Ariakit.RoleProps<"a">) {
    return (
      <Ariakit.MenuItem<"a">
        store={menu.menubar ?? undefined}
        tabbable
        blurOnHoverEnd={false}
        {...rest}
        {...button}
        class={clsx("menubar-item", props.class)}
        render={
          props.href ? (link) => <a {...link} href={props.href} /> : undefined
        }
      >
        {props.label}
        {hasMenu && <Ariakit.MenuButtonArrow class="menubar-arrow" />}
      </Ariakit.MenuItem>
    );
  }

  // If there are no children, this means that this menu item is a leaf node in
  // the menubar, and we can render it as a simple menu item.
  if (!hasMenu) return item({});

  return (
    // By default, nested menu providers will automatically assign the parent
    // menu store. We need to manually set the parent to null in this case
    // because the parent menu provider isn't really a parent menu, but rather
    // an aggregator.
    <Ariakit.MenuProvider store={menu} parent={null}>
      <Ariakit.MenuButton<"a">
        ref={setMenuButton}
        showOnHover
        render={item}
        // Always show the menu when the menu button gets keyboard focus. Also,
        // it's necessary to define the disclosure and anchor elements as this
        // menu can have various potential anchor elements.
        onFocusVisible={(event) => {
          menu.setDisclosureElement(event.currentTarget);
          menu.setAnchorElement(event.currentTarget);
          menu.show();
        }}
        // Ensure the menu is always shown, not toggled, when the menu button is
        // clicked. If the menu button is a link, we don't want to show the menu
        // upon clicking, only on hovering or using arrow keys.
        toggleOnClick={() => {
          if (props.href) return false;
          menu.show();
          return false;
        }}
      />
    </Ariakit.MenuProvider>
  );
}

export interface MenuItemProps extends Ariakit.MenuItemProps<"a"> {
  label: string;
  href?: string;
  description?: string;
}

export function MenuItem(props: MenuItemProps) {
  const rest = omit(props, "label", "description", "href");
  const menu = Ariakit.useMenuContext();
  const id = createUniqueId();
  const labelId = `${id}-label`;
  const descriptionId = `${id}-description`;
  return (
    <Ariakit.MenuItem<"a">
      store={menu}
      tabbable
      focusOnHover={false}
      aria-labelledby={labelId}
      aria-describedby={props.description ? descriptionId : undefined}
      {...rest}
      class={clsx("menu-item", props.class)}
      render={
        props.href ? (link) => <a {...link} href={props.href} /> : undefined
      }
    >
      <div id={labelId} class="menu-item-label">
        {props.label}
      </div>
      {props.description && (
        <div id={descriptionId} class="menu-item-description">
          {props.description}
        </div>
      )}
    </Ariakit.MenuItem>
  );
}

export interface MenuGroupProps extends Ariakit.MenuGroupProps {
  label: string;
}

export function MenuGroup(props: MenuGroupProps) {
  const rest = omit(props, "label", "children");
  return (
    <Ariakit.MenuGroup {...rest} class={clsx("group", props.class)}>
      <Ariakit.MenuGroupLabel class="group-label">
        {props.label}
      </Ariakit.MenuGroupLabel>
      {props.children}
    </Ariakit.MenuGroup>
  );
}
