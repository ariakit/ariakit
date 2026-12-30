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
  getTextboxSelection,
  getTextboxValue,
  isSelfTarget,
  isTextbox,
  invariant,
} from "@ariakit/utils";
import type { ElementType, KeyboardEvent } from "react";
import { useEffect, useState } from "react";
import type { CompositeTypeaheadOptions } from "../composite/composite-typeahead.tsx";
import { useCompositeTypeahead } from "../composite/composite-typeahead.tsx";
import type { CompositeOptions } from "../composite/composite.tsx";
import { useComposite } from "../composite/composite.tsx";
import { isItem } from "../composite/utils.ts";
import type { DisclosureContentOptions } from "../disclosure/disclosure-content.tsx";
import { isHidden } from "../disclosure/disclosure-content.tsx";
import { getBasePlacement } from "../popover/__utils.ts";
import {
  MenuListHiddenContext,
  MenuScopedContextProvider,
  useMenuProviderContext,
} from "./menu-context.tsx";
import type { MenuStore } from "./menu-store.ts";

const TagName = "div" satisfies ElementType;
type TagName = typeof TagName;
type HTMLType = HTMLElementTagNameMap[TagName];

function useAriaLabelledBy({ store, ...props }: MenuListProps) {
  const [id, setId] = useState<string | undefined>(undefined);
  const label = props["aria-label"];

  const disclosureElement = useStoreState(store, "disclosureElement");
  const contentElement = useStoreState(store, "contentElement");

  useEffect(() => {
    const menu = contentElement;
    if (!menu) return;
    const menuLabel = label || menu.hasAttribute("aria-label");
    const labelElement = menuLabel ? null : disclosureElement;
    const updateId = () => setId(labelElement?.id || undefined);
    updateId();
    if (!labelElement) return;
    // The button can get another id while its element stays the same. Read only
    // the id then, because a render function can set the label based on it.
    const observer = new MutationObserver(updateId);
    observer.observe(labelElement, { attributeFilter: ["id"] });
    return () => observer.disconnect();
  }, [label, disclosureElement, contentElement]);

  return id;
}

/**
 * Returns props to create a `MenuList` component.
 * @see https://ariakit.com/components/menu
 * @example
 * ```jsx
 * const store = useMenuStore();
 * const props = useMenuList({ store });
 * <MenuButton store={store}>Edit</MenuButton>
 * <Role {...props}>
 *   <MenuItem>Undo</MenuItem>
 *   <MenuItem>Redo</MenuItem>
 * </Role>
 * ```
 */
export const useMenuList = createHook<TagName, MenuListOptions>(
  function useMenuList({ store, alwaysVisible, composite, ...props }) {
    const context = useMenuProviderContext();
    store = store || context;

    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "MenuList must receive a `store` prop or be wrapped in a MenuProvider component.",
    );

    const parentMenu = store.parent;
    const parentMenubar = store.menubar;
    const hasParentMenu = !!parentMenu;
    const id = useId(props.id);

    const onKeyDownProp = props.onKeyDown;
    const dir = useStoreState(store, ["placement"], (state) =>
      getBasePlacement(state.placement),
    );
    const orientation = useStoreState(store, ["orientation"], (state) =>
      state.orientation === "both" ? undefined : state.orientation,
    );
    const isHorizontal = orientation !== "vertical";
    const isMenubarHorizontal = useStoreState(
      parentMenubar,
      ["orientation"],
      (state) => !!state && state.orientation !== "vertical",
    );

    const onKeyDown = useEvent((event: KeyboardEvent<HTMLType>) => {
      onKeyDownProp?.(event);
      if (event.defaultPrevented) return;
      const target = event.target as HTMLElement;
      if (!isSelfTarget(event) && !isItem(store, target)) return;
      // Menu traversal must respect text editing just like CompositeItem,
      // including arrows on the axis that the menu itself does not handle.
      if (isTextbox(target)) {
        const selection = getTextboxSelection(target);
        const isPrevious = event.key === "ArrowLeft" || event.key === "ArrowUp";
        const isNext = event.key === "ArrowRight" || event.key === "ArrowDown";
        if (isPrevious && selection.start !== 0) return;
        if (isNext && selection.end !== getTextboxValue(target).length) return;
      }
      if (hasParentMenu || (parentMenubar && !isHorizontal)) {
        const hideMap = {
          ArrowRight: () => dir === "left" && !isHorizontal,
          ArrowLeft: () => dir === "right" && !isHorizontal,
          ArrowUp: () => dir === "bottom" && isHorizontal,
          ArrowDown: () => dir === "top" && isHorizontal,
        };
        const action = hideMap[event.key as keyof typeof hideMap];
        if (action?.()) {
          event.stopPropagation();
          event.preventDefault();
          return store?.hide();
        }
      }
      if (parentMenubar) {
        const keyMap = {
          ArrowRight: () => {
            if (!isMenubarHorizontal) return;
            return parentMenubar.next();
          },
          ArrowLeft: () => {
            if (!isMenubarHorizontal) return;
            return parentMenubar.previous();
          },
          ArrowDown: () => {
            if (isMenubarHorizontal) return;
            return parentMenubar.down();
          },
          ArrowUp: () => {
            if (isMenubarHorizontal) return;
            return parentMenubar.up();
          },
        };
        const action = keyMap[event.key as keyof typeof keyMap];
        const id = action?.();
        if (id !== undefined) {
          event.stopPropagation();
          event.preventDefault();
          parentMenubar.move(id);
        }
      }
    });

    props = useWrapElement(
      props,
      (element) => (
        <MenuScopedContextProvider value={store}>
          {element}
        </MenuScopedContextProvider>
      ),
      [store],
    );

    const ariaLabelledBy = useAriaLabelledBy({ store, ...props });
    const mounted = useStoreState(store, "mounted");
    const hidden = isHidden(mounted, props.hidden, alwaysVisible);
    const style = hidden ? { ...props.style, display: "none" } : props.style;

    // Expose the list's actual hidden state so MenuItem can avoid registering
    // items while they're not shown. This accounts for `alwaysVisible` and
    // `hidden={false}`, where the list is visible even though the store is
    // closed. See https://github.com/ariakit/ariakit/issues/3214. When the
    // state depends on the store, MenuItem reads it from there.
    const hiddenWhileMounted = isHidden(true, props.hidden, alwaysVisible);
    const hiddenWhileUnmounted = isHidden(false, props.hidden, alwaysVisible);
    const listHidden = hiddenWhileMounted || (hiddenWhileUnmounted && store);
    props = useWrapElement(
      props,
      (element) => (
        <MenuListHiddenContext.Provider value={listHidden}>
          {element}
        </MenuListHiddenContext.Provider>
      ),
      [listHidden],
    );

    props = {
      "aria-labelledby": ariaLabelledBy,
      hidden,
      ...props,
      id,
      ref: useMergeRefs(id ? store.setContentElement : null, props.ref),
      style,
      onKeyDown,
    };

    const hasCombobox = !!store.combobox;
    composite = composite ?? !hasCombobox;

    if (composite) {
      props = {
        role: "menu",
        "aria-orientation": orientation,
        ...props,
      };
    }

    props = useComposite({ store, composite, ...props });
    props = useCompositeTypeahead({ store, typeahead: !hasCombobox, ...props });

    return props;
  },
);

/**
 * Renders a menu list element. This is the primitive component used by the
 * [`Menu`](https://ariakit.com/reference/menu) component.
 *
 * Unlike [`Menu`](https://ariakit.com/reference/menu), this component doesn't
 * render a popover and therefore doesn't automatically focus on items when
 * opened.
 * @see https://ariakit.com/components/menu
 * @example
 * ```jsx {3-6}
 * <MenuProvider>
 *   <MenuButton>Edit</MenuButton>
 *   <MenuList>
 *     <MenuItem>Undo</MenuItem>
 *     <MenuItem>Redo</MenuItem>
 *   </MenuList>
 * </MenuProvider>
 * ```
 */
export const MenuList = forwardRef(function MenuList(props: MenuListProps) {
  const htmlProps = useMenuList(props);
  return createElement(TagName, htmlProps);
});

export interface MenuListOptions<T extends ElementType = TagName>
  extends
    CompositeOptions<T>,
    CompositeTypeaheadOptions<T>,
    Pick<DisclosureContentOptions, "alwaysVisible"> {
  /**
   * Object returned by the
   * [`useMenuStore`](https://ariakit.com/reference/use-menu-store) hook. If not
   * provided, the closest
   * [`MenuProvider`](https://ariakit.com/reference/menu-provider) component's
   * context will be used.
   */
  store?: MenuStore;
}

export type MenuListProps<T extends ElementType = TagName> = Props<
  T,
  MenuListOptions<T>
>;
