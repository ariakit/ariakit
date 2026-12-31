import { useStoreState } from "@ariakit/solid-store";
import { callEvent, createInstance } from "@ariakit/solid-utils";
import type { HTMLProps, Props, WrapInstance } from "@ariakit/solid-utils";
import {
  disabledFromElement,
  disabledFromProps,
  getPopupItemRole,
  getPopupRole,
  invariant,
} from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { createMemo, createUniqueId, merge, omit } from "solid-js";
import { useAttribute } from "../combobox/__utils.ts";
import type { CompositeTypeaheadOptions } from "../composite/composite-typeahead.tsx";
import { useCompositeTypeahead } from "../composite/composite-typeahead.tsx";
import { useHovercardTrigger } from "../hovercard/__hovercard-trigger.tsx";
import type { HovercardAnchorOptions } from "../hovercard/hovercard-anchor.tsx";
import { getBasePlacement } from "../popover/__utils.ts";
import type { BasePlacement } from "../popover/__utils.ts";
import type { PopoverDisclosureOptions } from "../popover/popover-disclosure.tsx";
import { usePopoverDisclosure } from "../popover/popover-disclosure.tsx";
import {
  MenuContextProvider,
  useMenuProviderContext,
} from "./menu-context.tsx";
import type { MenuStore, MenuStoreState } from "./menu-store.ts";

const TagName = "button";
type TagName = typeof TagName;

function getInitialFocus(key: string, side: BasePlacement) {
  if (side === "top" || side === "bottom") {
    if (key === "ArrowDown") return "first";
    if (key === "ArrowUp") return "last";
  } else if (key === (side === "right" ? "ArrowRight" : "ArrowLeft")) {
    return "first";
  }

  return undefined;
}

function hasExpandedItem(items: MenuStoreState["items"], except?: Element) {
  return items.some(
    ({ element }) =>
      element !== except && element?.getAttribute("aria-expanded") === "true",
  );
}

// VoiceOver can fire two clicks on a native button with role=menuitem.
function renderSubmenu(props: HTMLProps<TagName>) {
  return <div {...(props as Props<"div">)} />;
}

/**
 * Returns props for a menu disclosure, including submenu and menubar
 * navigation.
 */
export function useMenuButton<T extends ValidComponent = TagName>(
  props?: MenuButtonProps<T>,
): Props<T>;
export function useMenuButton(props: MenuButtonProps = {}) {
  const context = useMenuProviderContext();
  const store = createMemo(() => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "MenuButton must receive a `store` prop or be wrapped in a MenuProvider component.",
    );

    return store;
  });

  const fallback = createUniqueId();
  const parentIsMenubar = () => !!store().menubar && !store().parent;
  const parentContent = useStoreState(() => {
    const parent = store().parent;
    return parent?.combobox ?? parent;
  }, "contentElement");
  const content = useStoreState(store, "contentElement");
  const popupRole = useAttribute(content, "role");

  const isDisabled = (node: Element) =>
    disabledFromProps(props) || disabledFromElement(node);

  const show = (node: HTMLElement) => {
    const menu = store();
    menu.setDisclosureElement(node);
    menu.show();
  };

  const onFocus: JSX.FocusEventHandler<HTMLButtonElement, FocusEvent> = (
    event,
  ) => {
    callEvent(props.onFocus, event);
    if (isDisabled(event.currentTarget)) return;
    if (event.defaultPrevented) return;

    const menu = store();
    if (event.isTrusted) {
      menu.setAutoFocusOnShow(false);
    }
    menu.setActiveId(null);

    if (!menu.menubar) return;
    if (!parentIsMenubar()) return;
    if (hasExpandedItem(menu.menubar.getState().items, event.currentTarget)) {
      show(event.currentTarget);
    }
  };

  const onKeyDown: JSX.EventHandler<HTMLButtonElement, KeyboardEvent> = (
    event,
  ) => {
    callEvent(props.onKeyDown, event);
    if (isDisabled(event.currentTarget)) return;
    if (event.defaultPrevented) return;

    const menu = store();
    const { placement, open } = menu.getState();
    const initialFocus = getInitialFocus(
      event.key,
      getBasePlacement(placement),
    );
    if (!initialFocus) return;

    event.preventDefault();
    if (open) {
      menu.move(initialFocus === "last" ? menu.last() : menu.first());
      return;
    }

    show(event.currentTarget);
    menu.setAutoFocusOnShow(true);
    menu.setInitialFocus(initialFocus);
  };

  const onClick: JSX.EventHandler<HTMLButtonElement, MouseEvent> = (event) => {
    callEvent(props.onClick, event);
    if (event.defaultPrevented) return;

    const menu = store();
    const keyboard = !event.detail;

    if (!menu.getState().open || keyboard) {
      if (!menu.parent || keyboard) {
        menu.setAutoFocusOnShow(true);
      }
      menu.setInitialFocus(keyboard ? "first" : "container");
    }

    if (menu.parent) {
      show(event.currentTarget);
    }
  };

  const wrapInstance: WrapInstance = (render) => (
    <MenuContextProvider value={store()}>
      {props.wrapInstance ? props.wrapInstance(render) : render()}
    </MenuContextProvider>
  );

  const trigger = useHovercardTrigger<TagName>(
    merge(omit(props, "typeahead", "toggleOnClick"), {
      get store() {
        return store();
      },
      get id() {
        return props.id || fallback;
      },
      get render() {
        return props.render ?? (store().parent ? renderSubmenu : undefined);
      },
      get role() {
        if (props.role) {
          return props.role;
        }
        if (store().parent || parentIsMenubar()) {
          return getPopupItemRole(
            parentContent(),
            "menuitem",
          ) as MenuButtonProps["role"];
        }

        return undefined;
      },
      get "aria-haspopup"() {
        const role = popupRole() ? getPopupRole(content()) : undefined;

        return (
          props["aria-haspopup"] ??
          (typeof role === "string"
            ? role
            : store().combobox
              ? "dialog"
              : "menu")
        );
      },
      get unstable_showOnHoverWhenDisabled() {
        return props.unstable_showOnHoverWhenDisabled ?? false;
      },
      showOnHover(
        event: Parameters<JSX.EventHandler<HTMLElement, MouseEvent>>[0],
      ) {
        const { parent, menubar } = store();
        const show = props.showOnHover;
        const enabled =
          typeof show === "function"
            ? show(event)
            : (show ??
              (!!parent ||
                (!!menubar && hasExpandedItem(menubar.getState().items))));
        if (!enabled) return false;

        // A hover can open the menu without moving DOM focus.
        (parent ?? menubar)?.setActiveId(event.currentTarget.id);
        return true;
      },
      hideOnClick: false,
      blockHoverAfterHide: false,
      onFocus,
      onKeyDown,
      onClick,
      wrapInstance,
    }),
    TagName,
  );

  const disclosure = usePopoverDisclosure<TagName>(
    merge(trigger, {
      get store() {
        return store();
      },
      get toggleOnClick() {
        return props.toggleOnClick ?? !store().parent;
      },
      get disabled() {
        return !!trigger.disabled;
      },
      get focusable() {
        return props.focusable;
      },
      get accessibleWhenDisabled() {
        return props.accessibleWhenDisabled;
      },
    }),
  );

  return useCompositeTypeahead<TagName>(
    merge(disclosure, {
      get store() {
        return store();
      },
      get typeahead() {
        return props.typeahead ?? parentIsMenubar();
      },
    }),
  );
}

/** Renders the disclosure that opens a menu. */
export function MenuButton<T extends ValidComponent = TagName>(
  props: MenuButtonProps<T>,
) {
  return createInstance(TagName, useMenuButton(props as MenuButtonProps));
}

export interface MenuButtonOptions<T extends ValidComponent = TagName>
  extends
    Omit<HovercardAnchorOptions<T>, "hoverOnScroll" | "hideOnClick" | "store">,
    Omit<PopoverDisclosureOptions<T>, "store">,
    Omit<CompositeTypeaheadOptions<T>, "store"> {
  store?: MenuStore;
}

export type MenuButtonProps<T extends ValidComponent = TagName> = Props<
  T,
  MenuButtonOptions<T>
>;
