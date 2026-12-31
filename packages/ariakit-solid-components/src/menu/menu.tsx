import { useStoreState } from "@ariakit/solid-store";
import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import {
  fireEvent,
  hasFocusWithin,
  invariant,
  isFocusable,
} from "@ariakit/utils";
import type { ValidComponent } from "@solidjs/web";
import { createMemo, merge, omit, untrack } from "solid-js";
import { getTreeActiveElement } from "../composite/utils.ts";
import { createDialogComponent } from "../dialog/dialog.tsx";
import { isCapturedDisclosure } from "../dialog/utils/__captured-disclosures.ts";
import { useEscapeClose } from "../dialog/utils/__use-escape-close.ts";
import { isElementInside } from "../dialog/utils/tree-cleanup.ts";
import type { HovercardOptions } from "../hovercard/hovercard.tsx";
import { useHovercard } from "../hovercard/hovercard.tsx";
import { useMenuProviderContext } from "./menu-context.tsx";
import type { MenuListOptions } from "./menu-list.tsx";
import { useMenuList } from "./menu-list.tsx";
import type { MenuStore, MenuStoreState } from "./menu-store.ts";

const TagName = "div";
type TagName = typeof TagName;

function hasFocusOnContent(state: MenuStoreState) {
  const menu = state.contentElement;
  if (!menu) return false;

  const active = getTreeActiveElement(menu);
  if (!active) return false;
  if (!isElementInside(active, menu)) return false;
  if (!isFocusable(active)) return false;
  if (active !== state.compositeElement) return true;

  // Virtual focus can leave the DOM focus on the composite.
  return state.renderedItems.some(
    (item) => item.id === state.activeId && !item.disabled,
  );
}

function useInitialFocus(store: () => MenuStore, modal: () => boolean) {
  const open = useStoreState(store, "open");
  const target = useStoreState(
    store,
    ["autoFocusOnShow", "initialFocus", "renderedItems", "compositeElement"],
    (state) => {
      if (!state.autoFocusOnShow) return;
      const { initialFocus, renderedItems } = state;
      if (initialFocus === "container") {
        return state.compositeElement;
      }

      const enabled = (item: (typeof renderedItems)[number]) =>
        !item.disabled && !!item.element;
      const item =
        initialFocus === "last"
          ? renderedItems.findLast(enabled)
          : renderedItems.find(enabled);

      return item?.element ?? null;
    },
  );

  // Dialog reacts to the ref's identity. Wait for late items, but keep the same
  // ref while the user is navigating, including inside a nested portal.
  let pending = true;
  let ref: { current: HTMLElement | null } | undefined;

  return createMemo(() => {
    if (!open()) {
      pending = true;
      ref = undefined;
      return;
    }

    const node = target();
    const focused = !pending && hasFocusOnContent(store().getState());
    pending = node === null && !focused;
    if (node === undefined) {
      if (!modal()) {
        ref = undefined;
      }
    } else if (ref && focused) {
      ref.current = node;
    } else if (!ref || ref.current !== node) {
      ref = { current: node };
    }

    return ref;
  });
}

/** Returns props for a positioned menu and its composite list. */
export function useMenu<T extends ValidComponent = TagName>(
  props?: MenuProps<T>,
): Props<T>;
export function useMenu(props: MenuProps = {}) {
  const context = useMenuProviderContext();
  const store = createMemo(() => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "Menu must receive a `store` prop or be wrapped in a MenuProvider component.",
    );

    return store;
  });

  const modal = () => !store().parent && !!props.modal;
  const list = useMenuList(
    merge(props, {
      get store() {
        return store();
      },
    }),
  );

  const initial = useInitialFocus(store, modal);
  const finalFocus = useStoreState(
    store,
    ["disclosureElement", "anchorElement"],
    (state) => state.disclosureElement ?? state.anchorElement,
  );

  // Keep the named trigger accessible in a modal menu. Captured openers and
  // descendants can't serve as persistent elements outside the dialog.
  const persistentDisclosure = useStoreState(
    store,
    ["disclosureElement", "contentElement"],
    ({ disclosureElement: button, contentElement }) => {
      if (!modal()) return null;
      if (!button?.isConnected) return null;
      if (isCapturedDisclosure(button)) return null;
      if (contentElement?.contains(button)) return null;
      return button;
    },
  );

  const treeKey = createMemo(() => [
    props.unstable_treeSnapshotKey,
    persistentDisclosure(),
  ]);
  const content = useStoreState(
    () => store().combobox ?? store(),
    "contentElement",
  );
  const parentContent = useStoreState(() => {
    const parent = store().parent;
    return parent?.combobox ?? parent;
  }, "contentElement");

  const tabOrderAnchor = createMemo(() => {
    const parent = parentContent();
    const node = content();
    if (!parent) return;
    if (!node) return;

    const role = parent.getAttribute("role");
    if (
      (role === "menu" || role === "menubar") &&
      node.getAttribute("role") === "menu"
    )
      return;

    return parent;
  });

  const escape = useEscapeClose({
    get hideOnEscape() {
      return props.hideOnEscape ?? true;
    },
    onClose(event) {
      untrack(() => props.onClose?.(event));
    },
    onEscapeClose() {
      untrack(store).parent?.hideAll();
    },
  });

  const hideOnHoverOutside = (event: MouseEvent) => {
    const menu = store();
    const button = menu.getState().disclosureElement;
    const hide = props.hideOnHoverOutside;
    const enabled =
      typeof hide === "function"
        ? hide(event)
        : (hide ??
          (!!menu.parent ||
            (!!menu.menubar && (!button || !hasFocusWithin(button)))));
    if (!enabled) return false;
    if (event.defaultPrevented) return true;
    if (!menu.parent) return true;
    if (!button) return true;

    // Hover intent may have intercepted the original leave. CompositeHover
    // listens for native mouseleave in Solid, even for a virtual-focus item.
    fireEvent(button, "mouseleave", { bubbles: false });
    if (!hasFocusWithin(button)) return true;

    requestAnimationFrame(() => {
      if (!hasFocusWithin(button)) {
        menu.hide();
      }
    });

    return false;
  };

  // Let Dialog use an explicit label or a MenuHeading before falling back to
  // the disclosure id supplied by MenuList.
  const popup = useHovercard(
    merge(omit(list, "aria-labelledby"), {
      get store() {
        return store();
      },
      get "aria-labelledby"() {
        return props["aria-labelledby"];
      },
      get alwaysVisible() {
        return props.alwaysVisible;
      },
      get hideWhenAnchorHidden() {
        return props.hideWhenAnchorHidden ?? false;
      },
      get initialFocus() {
        return props.initialFocus ?? initial();
      },
      get autoFocusOnShow() {
        return (
          (!!initial() || !!props.initialFocus || modal()) &&
          (props.autoFocusOnShow ?? true)
        );
      },
      get finalFocus() {
        return props.finalFocus ?? finalFocus();
      },
      get preserveTabOrderAnchor() {
        return props.preserveTabOrderAnchor ?? tabOrderAnchor();
      },
      get unstable_treeSnapshotKey() {
        return treeKey();
      },
      get modal() {
        return modal();
      },
      get portal() {
        return props.portal ?? !!props.modal;
      },
      get backdrop() {
        return store().parent ? false : props.backdrop;
      },
      getPersistentElements() {
        const elements = props.getPersistentElements?.() ?? [];
        const button = persistentDisclosure();
        return button ? [...elements, button] : elements;
      },
      hideOnHoverOutside,
      ...escape,
    }),
  );

  return merge(popup, {
    get "aria-labelledby"() {
      return popup["aria-labelledby"] ?? list["aria-labelledby"];
    },
  });
}

const MenuImpl = createDialogComponent(
  (props: MenuProps) => createInstance(TagName, useMenu(props)),
  useMenuProviderContext,
);

/** Renders a popup menu and keeps it mounted through the exit animation. */
export function Menu<T extends ValidComponent = TagName>(props: MenuProps<T>) {
  return <MenuImpl {...(props as MenuProps)} />;
}

export interface MenuOptions<T extends ValidComponent = TagName>
  extends MenuListOptions<T>, Omit<HovercardOptions<T>, "store"> {
  /**
   * Modal menus keep the menu button interactive. Submenus are always
   * non-modal.
   */
  modal?: boolean;
}
export type MenuProps<T extends ValidComponent = TagName> = Props<
  T,
  MenuOptions<T>
>;
