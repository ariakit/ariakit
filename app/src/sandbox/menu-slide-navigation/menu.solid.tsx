import * as Ariakit from "@ariakit/solid";
import type { JSX } from "@solidjs/web";
import {
  createContext,
  createEffect,
  createRenderEffect,
  flush,
  omit,
  useContext,
} from "solid-js";

interface MenuContextProps {
  getWrapper: () => HTMLElement | null;
  getMenu: () => HTMLElement | null;
  getOffsetRight: () => number;
}

const MenuContext = createContext<MenuContextProps | null>(null);

export interface MenuProps extends Ariakit.MenuItemProps<"button"> {
  label: JSX.Element;
}

export function Menu(props: MenuProps) {
  const button = omit(props, "children", "label");
  const parent = useContext(MenuContext);
  const isSubmenu = !!parent;

  const menu = Ariakit.createMenuStore({
    placement: isSubmenu ? "right-start" : "bottom-start",
    animated: isSubmenu ? 500 : false,
  });

  const open = Ariakit.useStoreState(menu, "open");
  const autoFocusOnShow = Ariakit.useStoreState(menu, "autoFocusOnShow");

  // By default, submenus don't automatically receive focus when they open. But
  // here we want them to always receive focus.
  createRenderEffect(autoFocusOnShow, (autoFocus) => {
    if (!autoFocus) {
      menu.setAutoFocusOnShow(true);
    }
  });

  // We only want to delay hiding the menu, so we immediately stop the animation
  // when it's opening.
  createRenderEffect(open, (isOpen) => {
    if (isOpen) {
      menu.stopAnimation();
    }
  });

  const wrapper = Ariakit.useStoreState(menu, "popoverElement");
  const contextValue: MenuContextProps = {
    getWrapper: () => parent?.getWrapper() || wrapper(),
    getMenu: () => menu.getState().compositeElement,
    getOffsetRight: () =>
      (parent?.getOffsetRight() ?? 0) +
      (menu.getState().compositeElement?.offsetWidth ?? 0),
  };

  // Hide the submenu when it's not visible on scroll.
  createEffect(
    () => parent?.getWrapper(),
    (parentWrapper) => {
      if (!parent) return;

      if (!parentWrapper) return;
      let timeout = 0;

      const onScroll = () => {
        clearTimeout(timeout);
        timeout = window.setTimeout(() => {
          // In right-to-left layouts, scrollLeft is negative.
          const scrollLeft = Math.abs(parentWrapper.scrollLeft);
          const wrapperOffset = scrollLeft + parentWrapper.clientWidth;
          if (wrapperOffset <= parent.getOffsetRight()) {
            // Since the submenu is not visible anymore at this point, we want
            // to hide it completely right away. That's why we synchronously
            // hide it and immediately stop the animation so it's completely
            // unmounted.
            menu.hide();
            flush();
            menu.stopAnimation();
          }
        }, 100);
      };

      parentWrapper.addEventListener("scroll", onScroll);

      return () => {
        clearTimeout(timeout);
        parentWrapper.removeEventListener("scroll", onScroll);
      };
    },
  );

  const renderMenuButton: Ariakit.MenuItemProps<"button">["render"] = (
    menuButtonProps,
  ) => (
    <Ariakit.MenuButton
      store={menu}
      showOnHover={false}
      class="button"
      render={(attrs) => <button {...attrs} />}
      {...menuButtonProps}
      disabled={!!menuButtonProps.disabled}
    >
      <span class="label">{props.label}</span>
      <Ariakit.MenuButtonArrow />
    </Ariakit.MenuButton>
  );

  const wrapperProps = {
    // This is necessary so Chrome scrolls the submenu into view.
    style: { left: "auto" },
    class: !isSubmenu
      ? "z-50 flex w-80 snap-x snap-mandatory overflow-x-scroll scroll-smooth rounded-lg bg-white shadow-lg"
      : "",
  };

  const autoFocus = (element: HTMLElement | null) => {
    if (!isSubmenu) return true;
    if (!element) return true;

    element.focus({ preventScroll: true });
    element.scrollIntoView({ block: "nearest", inline: "start" });
    return false;
  };

  return (
    <>
      {isSubmenu ? (
        // If it's a submenu, we have to combine the MenuButton and the
        // MenuItem components into a single component, so it works as a
        // submenu button.
        <Ariakit.MenuItem<"button">
          focusOnHover={false}
          class="w-full rounded p-2 text-left"
          {...button}
          render={renderMenuButton}
        />
      ) : (
        <Ariakit.Role.button render={renderMenuButton} />
      )}
      <Ariakit.Menu
        store={menu}
        class="flex h-80 w-80 flex-none snap-start flex-col overflow-y-auto bg-white p-2"
        unmountOnHide
        portal={isSubmenu}
        portalElement={parent?.getWrapper()}
        wrapperProps={wrapperProps}
        autoFocusOnShow={autoFocus}
        autoFocusOnHide={autoFocus}
        overflowPadding={isSubmenu ? 0 : 8}
        gutter={isSubmenu ? 0 : 8}
        flip={!isSubmenu}
        getAnchorRect={(anchor) => {
          return (
            parent?.getMenu()?.getBoundingClientRect() ||
            anchor?.getBoundingClientRect() ||
            null
          );
        }}
      >
        <MenuContext value={contextValue}>
          {isSubmenu && (
            <>
              <div class="header">
                <Ariakit.MenuItem<"button">
                  hideOnClick={false}
                  focusOnHover={false}
                  onClick={menu.hide}
                  class="w-full rounded p-2 text-left"
                  aria-label="Back to parent menu"
                  render={(attrs) => <button {...attrs} />}
                >
                  <Ariakit.MenuButtonArrow placement="left" />
                </Ariakit.MenuItem>
                <Ariakit.MenuHeading class="heading">
                  {props.label}
                </Ariakit.MenuHeading>
              </div>
              <MenuSeparator />
            </>
          )}
          {props.children}
        </MenuContext>
      </Ariakit.Menu>
    </>
  );
}

export interface MenuItemProps extends Ariakit.MenuItemProps<"button"> {
  label: JSX.Element;
}

export function MenuItem(props: MenuItemProps) {
  const item = omit(props, "label");

  return (
    <Ariakit.MenuItem<"button">
      class="w-full rounded p-2 text-left"
      focusOnHover={false}
      render={(attrs) => <button {...attrs} />}
      {...item}
    >
      {props.label}
    </Ariakit.MenuItem>
  );
}

export function MenuSeparator(props: Ariakit.MenuSeparatorProps) {
  return <Ariakit.MenuSeparator class="separator" {...props} />;
}

export interface MenuGroupProps extends Ariakit.MenuGroupProps {
  label?: string;
}

export function MenuGroup(props: MenuGroupProps) {
  return (
    <Ariakit.MenuGroup class="group" {...omit(props, "label")}>
      {props.label && (
        <Ariakit.MenuGroupLabel class="group-label">
          {props.label}
        </Ariakit.MenuGroupLabel>
      )}
      {props.children}
    </Ariakit.MenuGroup>
  );
}
