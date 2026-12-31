import { useStoreState } from "@ariakit/solid-store";
import { callEvent, createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import {
  getDocument,
  getItemRoleByPopupRole,
  hasFocusWithin,
  invariant,
  isDownloading,
  isFalsyBooleanCallback,
  isOpeningInNewTab,
} from "@ariakit/utils";
import type { BooleanOrCallback } from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { createMemo, merge, omit, useContext } from "solid-js";
import type { CompositeHoverOptions } from "../composite/composite-hover.tsx";
import { useCompositeHover } from "../composite/composite-hover.tsx";
import type { CompositeItemOptions } from "../composite/composite-item.tsx";
import { useCompositeItem } from "../composite/composite-item.tsx";
import { useMenubarScopedContext } from "../menubar/menubar-context.tsx";
import type { MenubarStore } from "../menubar/menubar-store.ts";
import {
  MenuListHiddenContext,
  MenuListRoleContext,
  useMenuScopedContext,
} from "./menu-context.tsx";
import type { MenuStore } from "./menu-store.ts";

const TagName = "div";
type TagName = typeof TagName;
type ClickEvent = Parameters<JSX.EventHandler<HTMLElement, MouseEvent>>[0];

function menuHasFocus(store: MenubarStore, target: Element) {
  const { compositeElement, items } = store.getState();
  if (!compositeElement) return false;
  if (hasFocusWithin(compositeElement)) return true;

  const expanded = items.find(
    ({ element }) =>
      element !== target && element?.getAttribute("aria-expanded") === "true",
  );
  const id = expanded?.element?.getAttribute("aria-controls");
  if (!id) return false;

  const menu = getDocument(compositeElement).getElementById(id);
  if (!menu) return false;

  return (
    hasFocusWithin(menu) ||
    !!menu.querySelector("[role=menuitem][aria-expanded=true]")
  );
}

/** Returns props for an item in a menu list or menubar. */
export function useMenuItem<T extends ValidComponent = TagName>(
  props?: MenuItemProps<T>,
): Props<T>;
export function useMenuItem(props: MenuItemProps = {}) {
  // A MenuProvider around the submenu button belongs to the child menu.
  // Register the button with the enclosing list or menubar instead.
  const menu = useMenuScopedContext(true);
  const menubar = useMenubarScopedContext();
  const store = createMemo<MenuStore | MenubarStore>(() => {
    const store = props.store ?? menu ?? menubar;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "MenuItem must be wrapped in a MenuList, Menu or Menubar component.",
    );

    return store;
  });

  const listHidden = useContext(MenuListHiddenContext);
  const list = useContext(MenuListRoleContext);
  const content = useStoreState(() => {
    const current = store();
    if (list?.store === current) return;
    return "hideAll" in current ? current : undefined;
  }, "contentElement");

  const role = createMemo(() => {
    const popup =
      list?.store === store() ? list.role : content()?.getAttribute("role");
    return (getItemRoleByPopupRole(popup) ??
      "menuitem") as MenuItemProps["role"];
  });

  const onClick: JSX.EventHandler<HTMLDivElement, MouseEvent> = (event) => {
    callEvent(props.onClick, event);
    if (event.defaultPrevented) return;
    if (isDownloading(event)) return;
    if (isOpeningInNewTab(event)) return;

    const current = store();
    if (!("hideAll" in current)) return;

    const popup = event.currentTarget.getAttribute("aria-haspopup");
    if (popup && popup !== "false") return;
    if (isFalsyBooleanCallback(props.hideOnClick, event)) return;
    current.hideAll();
  };

  const item = useCompositeItem<TagName>(
    merge(omit(props, "hideOnClick", "focusOnHover", "blurOnHoverEnd"), {
      get store() {
        return store();
      },
      get role() {
        return props.role ?? role();
      },
      get shouldRegisterItem() {
        return listHidden() ? false : props.shouldRegisterItem;
      },
      get preventScrollOnKeyDown() {
        return props.preventScrollOnKeyDown ?? true;
      },
      onClick,
    }),
  );

  return useCompositeHover(
    merge(item, {
      get store() {
        return store();
      },
      focusOnHover(
        event: Parameters<JSX.EventHandler<HTMLElement, MouseEvent>>[0],
      ) {
        if (isFalsyBooleanCallback(props.focusOnHover, event)) return false;
        const current = store();
        const target = event.currentTarget;

        // A submenu button needs DOM focus so returning to it doesn't dismiss
        // its menu. A menubar only takes focus when it already owns focus.
        if ("hideAll" in current) {
          if (target.hasAttribute("aria-expanded")) {
            target.focus({ preventScroll: true });
          }
          return true;
        }
        if (!menuHasFocus(current, target)) return false;

        target.focus({ preventScroll: true });
        return true;
      },
      get blurOnHoverEnd() {
        return props.blurOnHoverEnd ?? "hideAll" in store();
      },
    }),
  );
}

/** Renders a menu action. Activating it closes the menu tree by default. */
export function MenuItem<T extends ValidComponent = TagName>(
  props: MenuItemProps<T>,
) {
  return createInstance(TagName, useMenuItem(props as MenuItemProps));
}

export interface MenuItemOptions<T extends ValidComponent = TagName>
  extends CompositeItemOptions<T>, CompositeHoverOptions<T> {
  store?: MenubarStore | MenuStore;
  /** Whether to close the menu tree after activation. Defaults to true. */
  hideOnClick?: BooleanOrCallback<ClickEvent>;
}

export type MenuItemProps<T extends ValidComponent = TagName> = Props<
  T,
  MenuItemOptions<T>
>;
