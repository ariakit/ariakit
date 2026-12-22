import { useStoreState } from "@ariakit/react-store";
import {
  useEvent,
  useId,
  useMergeRefs,
  useWrapElement,
  createElement,
  createHook,
  forwardRef,
} from "@ariakit/react-utils";
import type { Props } from "@ariakit/react-utils";
import {
  getPopupItemRole,
  getPopupRole,
  disabledFromElement,
  disabledFromProps,
  invariant,
} from "@ariakit/utils";
import type { ElementType, FocusEvent, KeyboardEvent, MouseEvent } from "react";
import { useRef } from "react";
import { withDefaultButtonType } from "../button/utils.ts";
import type { CompositeTypeaheadOptions } from "../composite/composite-typeahead.tsx";
import { useCompositeTypeahead } from "../composite/composite-typeahead.tsx";
import { useHovercardTrigger } from "../hovercard/__hovercard-trigger.tsx";
import type { HovercardAnchorOptions } from "../hovercard/hovercard-anchor.tsx";
import type { BasePlacement } from "../popover/__utils.ts";
import { getBasePlacement } from "../popover/__utils.ts";
import type { PopoverDisclosureOptions } from "../popover/popover-disclosure.tsx";
import { usePopoverDisclosure } from "../popover/popover-disclosure.tsx";
import { Role } from "../role/role.tsx";
import {
  MenuContextProvider,
  useMenuProviderContext,
} from "./menu-context.tsx";
import type { MenuStore, MenuStoreState } from "./menu-store.ts";

const TagName = "button" satisfies ElementType;
type TagName = typeof TagName | "div";
type HTMLType = HTMLElementTagNameMap[TagName];

function getInitialFocus(event: KeyboardEvent, dir: BasePlacement) {
  const keyMap = {
    ArrowDown: dir === "bottom" || dir === "top" ? "first" : false,
    ArrowUp: dir === "bottom" || dir === "top" ? "last" : false,
    ArrowRight: dir === "right" ? "first" : false,
    ArrowLeft: dir === "left" ? "first" : false,
  } as const;
  return keyMap[event.key as keyof typeof keyMap];
}

function hasActiveItem(
  items?: MenuStoreState["items"],
  excludeElement?: Element | null,
) {
  return !!items?.some((item) => {
    if (!item.element) return false;
    if (item.element === excludeElement) return false;
    return item.element.getAttribute("aria-expanded") === "true";
  });
}

// A closed menu keeps its items registered once it was shown. A list can also
// be visible while the store is closed, so check the items.
function hasOnlyHiddenItems({ mounted, renderedItems }: MenuStoreState) {
  if (mounted) return false;
  if (!renderedItems.length) return false;
  return !renderedItems.some(
    ({ element }) => element?.isConnected && !element.closest("[hidden]"),
  );
}

/**
 * Returns props to create a `MenuButton` component.
 * @see https://ariakit.com/components/menu
 * @example
 * ```jsx
 * const store = useMenuStore();
 * const props = useMenuButton({ store });
 * <Role {...props}>Edit</Role>
 * <Menu store={store}>
 *   <MenuItem>Undo</MenuItem>
 *   <MenuItem>Redo</MenuItem>
 * </Menu>
 * ```
 */
export const useMenuButton = createHook<TagName, MenuButtonOptions>(
  function useMenuButton({
    store,
    focusable,
    accessibleWhenDisabled,
    showOnHover,
    // Opening a menu is an activation rather than an explanation, so by
    // default a disabled menu button doesn't do it on hover even when it stays
    // accessible. Resolved here rather than before the spread below, so an own
    // undefined value passed to this public hook still gets the false default
    // instead of reaching the trigger's true default.
    unstable_showOnHoverWhenDisabled: showOnHoverWhenDisabled = false,
    ...props
  }) {
    const context = useMenuProviderContext();
    store = store || context;

    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "MenuButton must receive a `store` prop or be wrapped in a MenuProvider component.",
    );

    const ref = useRef<HTMLElement>(null);
    const parentMenu = store.parent;
    const parentMenubar = store.menubar;
    const hasParentMenu = !!parentMenu;
    const parentIsMenubar = !!parentMenubar && !hasParentMenu;
    const disabled = disabledFromProps(props);
    const isDisabled = (element: Element) =>
      disabled || disabledFromElement(element);

    const showMenu = () => {
      const trigger = ref.current;
      if (!trigger) return;
      store?.setDisclosureElement(trigger);
      store?.show();
    };

    const onFocusProp = props.onFocus;

    const onFocus = useEvent((event: FocusEvent<HTMLType>) => {
      onFocusProp?.(event as any);
      if (isDisabled(event.currentTarget)) return;
      if (event.defaultPrevented) return;
      // Reset the autoFocusOnShow state so we can focus the menu button while
      // the menu is open and press arrow keys to move focus to the menu items.
      store?.setAutoFocusOnShow(false);
      // We need to unset the active menu item so no menu item appears active
      // while the menu button is focused.
      store?.setActiveId(null);
      // When the menu button is focused, we'll only show its menu if it's in a
      // menu bar
      if (!parentMenubar) return;
      if (!parentIsMenubar) return;
      const { items } = parentMenubar.getState();
      // and there's already another expanded menu button or the previously
      // focused element is another menu item.
      if (hasActiveItem(items, event.currentTarget)) {
        showMenu();
      }
    });

    const dir = useStoreState(store, ["placement"], (state) =>
      getBasePlacement(state.placement),
    );

    const onKeyDownProp = props.onKeyDown;

    const onKeyDown = useEvent((event: KeyboardEvent<HTMLType>) => {
      onKeyDownProp?.(event as any);
      if (isDisabled(event.currentTarget)) return;
      if (event.defaultPrevented) return;
      const initialFocus = getInitialFocus(event, dir);
      if (initialFocus) {
        event.preventDefault();
        const { open } = store.getState();
        if (open) {
          const id = initialFocus === "last" ? store.last() : store.first();
          store.move(id);
          return;
        }
        showMenu();
        store?.setAutoFocusOnShow(true);
        store?.setInitialFocus(initialFocus);
      }
    });

    const onClickProp = props.onClick;

    const onClick = useEvent((event: MouseEvent<HTMLType>) => {
      onClickProp?.(event as any);
      if (event.defaultPrevented) return;
      if (!store) return;
      const isKeyboardClick = !event.detail;
      const { open } = store.getState();
      // When the menu button is clicked, if the menu is hidden or if it's a
      // keyboard click (enter or space),
      if (!open || isKeyboardClick) {
        // we'll only automatically focus on the menu if it's not a submenu
        // button, or if it's a keyboard click.
        if (!hasParentMenu || isKeyboardClick) {
          store.setAutoFocusOnShow(true);
        }
        store.setInitialFocus(isKeyboardClick ? "first" : "container");
      }
      // On submenu buttons, we can't hide the submenu by clicking on the menu
      // button again.
      if (hasParentMenu) {
        showMenu();
      }
    });

    props = useWrapElement(
      props,
      (element) => (
        <MenuContextProvider value={store}>{element}</MenuContextProvider>
      ),
      [store],
    );

    if (hasParentMenu) {
      // On Safari, VO+Space triggers a click twice on native button elements
      // with role menuitem (https://bugs.webkit.org/show_bug.cgi?id=228318).
      // So, if the menu button is rendered within a menu, we need to render it
      // as another element.
      props = {
        ...props,
        render: <Role.div render={props.render} />,
      };
    }

    // We'll use this id to render the aria-labelledby attribute on the menu.
    const id = useId(props.id);

    const parentContentElement = useStoreState(
      parentMenu?.combobox || parentMenu,
      "contentElement",
    );

    // When the menu button is rendered inside another menu, we set the role
    // attribute here so it doesn't get overridden by the button component with
    // role="button".
    const role =
      hasParentMenu || parentIsMenubar
        ? getPopupItemRole(parentContentElement, "menuitem")
        : undefined;

    const contentElement = useStoreState(store, "contentElement");

    // Use the combobox presence to pick the correct fallback so aria-haspopup
    // stays stable before the content element mounts. See
    // https://github.com/ariakit/ariakit/issues/4443
    const hasCombobox = !!store.combobox;
    const popupRole = getPopupRole(
      contentElement,
      hasCombobox ? "dialog" : "menu",
    );

    props = {
      role,
      "aria-haspopup": popupRole,
      ...props,
      id,
      ref: useMergeRefs(ref, props.ref),
      onFocus,
      onKeyDown,
      onClick,
    };

    props = useHovercardTrigger<TagName>({
      store,
      focusable,
      accessibleWhenDisabled,
      ...props,
      // A click on the menu button toggles the menu itself.
      hideOnClick: false,
      // A submenu item that the mouse rests on opens its submenu again on a
      // mouse move, even after keyboard focus left it.
      blockHoverAfterHide: false,
      unstable_showOnHoverWhenDisabled: showOnHoverWhenDisabled,
      showOnHover: (event) => {
        const getShowOnHover = () => {
          if (typeof showOnHover === "function") return showOnHover(event);
          if (showOnHover != null) return showOnHover;
          if (hasParentMenu) return true;
          if (!parentMenubar) return false;
          const { items } = parentMenubar.getState();
          return parentIsMenubar && hasActiveItem(items);
        };
        const canShowOnHover = getShowOnHover();
        if (!canShowOnHover) return false;
        const parent = parentIsMenubar ? parentMenubar : parentMenu;
        if (!parent) return true;
        // When hovering over a menu button shows a menu and the menu button is
        // part of another menu or menubar, it's not guaranteed that the button
        // will get focused. That's why we make sure the active item is updated
        // on the parent menu store. See "moving between menus with arrow keys
        // after hovering over subitems" test.
        parent.setActiveId(event.currentTarget.id);
        return true;
      },
    });

    props = usePopoverDisclosure<TagName>({
      store,
      toggleOnClick: !hasParentMenu,
      focusable,
      accessibleWhenDisabled,
      ...props,
    });

    const { onKeyDownCapture: onKeyDownCaptureProp, ...typeaheadProps } = props;

    props = useCompositeTypeahead<TagName>({
      store,
      typeahead: parentIsMenubar,
      ...typeaheadProps,
    });

    const onTypeahead = props.onKeyDownCapture;

    const onKeyDownCapture = useEvent((event: KeyboardEvent<HTMLType>) => {
      onKeyDownCaptureProp?.(event as any);
      if (event.defaultPrevented) return;
      // Typing on the button of a closed menu must not make an item active.
      if (store && hasOnlyHiddenItems(store.getState())) return;
      onTypeahead?.(event as any);
    });

    return { ...props, onKeyDownCapture };
  },
);

/**
 * Renders a menu button that toggles the visibility of a
 * [`Menu`](https://ariakit.com/reference/menu) component when clicked or when
 * using arrow keys.
 * @see https://ariakit.com/components/menu
 * @example
 * ```jsx {2}
 * <MenuProvider>
 *   <MenuButton>Edit</MenuButton>
 *   <Menu>
 *     <MenuItem>Undo</MenuItem>
 *     <MenuItem>Redo</MenuItem>
 *   </Menu>
 * </MenuProvider>
 * ```
 */
export const MenuButton = forwardRef(function MenuButton(
  props: MenuButtonProps,
) {
  // useMenuButton renders nested menu buttons as a div, so apply the default
  // button type only after the hook has chosen the final host.
  const htmlProps = useMenuButton(props);
  return createElement(TagName, withDefaultButtonType(htmlProps));
});

export interface MenuButtonOptions<T extends ElementType = TagName>
  extends
    Omit<HovercardAnchorOptions<T>, "hoverOnScroll" | "hideOnClick">,
    PopoverDisclosureOptions<T>,
    CompositeTypeaheadOptions<T> {
  /**
   * Object returned by the
   * [`useMenuStore`](https://ariakit.com/reference/use-menu-store) hook. If not
   * provided, the closest
   * [`MenuProvider`](https://ariakit.com/reference/menu-provider) component's
   * context will be used.
   */
  store?: MenuStore;
  /**
   * Whether hovering can open the menu while the menu button is disabled.
   * Opening a menu is an activation rather than an explanation, so this
   * defaults to `false` here instead of `true`. An element that declares
   * `aria-disabled` or `disabled` on its own, outside Ariakit props, counts as
   * disabled here too, the way the menu button already treats it for focus and
   * key presses. A disabled menu button that isn't `accessibleWhenDisabled`
   * never opens the menu on hover, and this prop can't turn that back on. Even
   * when it is, opting in leaves the menu reachable by pointer users alone,
   * because a disabled menu button never opens its menu from the keyboard.
   * @default false
   * @deprecated
   * @private
   */
  unstable_showOnHoverWhenDisabled?: HovercardAnchorOptions<T>["unstable_showOnHoverWhenDisabled"];
  /**
   * Determines whether pressing a character key while focusing on the
   * [`MenuButton`](https://ariakit.com/reference/menu-button) should move focus
   * to the [`MenuItem`](https://ariakit.com/reference/menu-item) starting with
   * that character.
   *
   * By default, it's `true` for menu buttons in a
   * [`Menubar`](https://ariakit.com/reference/menubar), but `false` for other
   * menu buttons.
   * @default false
   */
  typeahead?: boolean;
}

export type MenuButtonProps<T extends ElementType = TagName> = Props<
  T,
  MenuButtonOptions<T>
>;
