import { useStoreState } from "@ariakit/solid-store";
import {
  callEvent,
  createInstance,
  createMergedRef,
} from "@ariakit/solid-utils";
import type { Props, WrapInstance } from "@ariakit/solid-utils";
import {
  getTextboxSelection,
  getTextboxValue,
  invariant,
  isSelfTarget,
  isTextbox,
} from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { isServer } from "@solidjs/web";
import {
  createMemo,
  createRenderEffect,
  createSignal,
  createUniqueId,
  merge,
  omit,
  onCleanup,
} from "solid-js";
import { useAttribute } from "../combobox/__utils.ts";
import type { CompositeTypeaheadOptions } from "../composite/composite-typeahead.tsx";
import { useCompositeTypeahead } from "../composite/composite-typeahead.tsx";
import type { CompositeOptions } from "../composite/composite.tsx";
import { useComposite } from "../composite/composite.tsx";
import { isItem } from "../composite/utils.ts";
import type { DisclosureContentOptions } from "../disclosure/disclosure-content.tsx";
import { isHidden } from "../disclosure/disclosure-content.tsx";
import { getBasePlacement } from "../popover/__utils.ts";
import { RadioGroupChangeContext } from "../radio/radio-context.tsx";
import {
  MenuListHiddenContext,
  MenuListRoleContext,
  MenuScopedContextProvider,
  useMenuProviderContext,
} from "./menu-context.tsx";
import type { MenuStore } from "./menu-store.ts";

const TagName = "div";
type TagName = typeof TagName;

function useButtonLabel(props: MenuListProps, store: () => MenuStore) {
  const disclosure = useStoreState(store, "disclosureElement");
  const content = useStoreState(store, "contentElement");

  // Inspect the rendered label once per disclosure or content change. A render
  // function can derive aria-label from aria-labelledby, so subsequent changes
  // to the disclosure id must only read the id.
  const button = createMemo(() => {
    const menu = content();
    const trigger = disclosure();
    if (!menu) return;
    if (props["aria-label"] != null) return;
    if (menu.hasAttribute("aria-label")) return;

    return trigger;
  });

  return useAttribute(button, "id");
}

/**
 * Returns props for a list of menu items with keyboard navigation and
 * typeahead.
 */
export function useMenuList<T extends ValidComponent = TagName>(
  props?: MenuListProps<T>,
): Props<T>;
export function useMenuList(props: MenuListProps = {}) {
  const context = useMenuProviderContext();
  const store = createMemo(() => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "MenuList must receive a `store` prop or be wrapped in a MenuProvider component.",
    );

    return store;
  });

  const fallback = createUniqueId();
  const [element, setElement] = createSignal<HTMLDivElement | undefined>(
    undefined,
    { ownedWrite: true },
  );
  const ref = createMergedRef(props, setElement);

  createRenderEffect(
    () => ({ store: store(), node: element() }),
    ({ store, node }) => {
      if (!node) return;
      store.setContentElement(node);

      return () => {
        if (store.getState().contentElement === node) {
          store.setContentElement(null);
        }
      };
    },
  );

  const label = useButtonLabel(props, store);
  const mounted = useStoreState(store, "mounted");
  const hidden = createMemo(() =>
    isHidden(mounted(), props.hidden, props.alwaysVisible),
  );
  const orientation = useStoreState(store, "orientation");
  const composite = () => props.composite ?? !store().combobox;

  const onKeyDown: JSX.EventHandler<HTMLDivElement, KeyboardEvent> = (
    event,
  ) => {
    callEvent(props.onKeyDown, event);
    if (event.defaultPrevented) return;
    if (event.isComposing) return;

    const menu = store();
    const target = event.target as HTMLElement;
    if (!isSelfTarget(event) && !isItem(menu, target)) return;

    // Let the caret move within an editable item before leaving its menu.
    const key = event.key;
    if (isTextbox(target)) {
      const { start, end } = getTextboxSelection(target);
      if ((key === "ArrowLeft" || key === "ArrowUp") && start !== 0) return;
      if (
        (key === "ArrowRight" || key === "ArrowDown") &&
        end !== getTextboxValue(target).length
      )
        return;
    }

    const { parent, menubar } = menu;
    const horizontal = orientation() !== "vertical";
    if (parent || (menubar && !horizontal)) {
      const side = getBasePlacement(menu.getState().placement);
      const back = horizontal
        ? (side === "bottom" && key === "ArrowUp") ||
          (side === "top" && key === "ArrowDown")
        : (side === "right" && key === "ArrowLeft") ||
          (side === "left" && key === "ArrowRight");
      if (back) {
        event.stopPropagation();
        event.preventDefault();
        menu.hide();
        return;
      }
    }
    if (!menubar) return;

    const vertical = menubar.getState().orientation === "vertical";
    const actions = {
      ArrowRight: !vertical && menubar.next,
      ArrowLeft: !vertical && menubar.previous,
      ArrowDown: vertical && menubar.down,
      ArrowUp: vertical && menubar.up,
    };
    const action = actions[key as keyof typeof actions];
    if (!action) return;

    const id = action();
    if (id === undefined) return;

    event.stopPropagation();
    event.preventDefault();
    menubar.move(id);
  };

  // Observe the rendered role once for all items. A custom renderer can
  // override the role, and changing it need not replace the list element.
  const attribute = useAttribute(element, "role");
  const listRole = {
    get store() {
      return store();
    },
    get role() {
      return attribute() ?? (props.role || undefined);
    },
  };

  // A native radio can uncheck another item before a canceled change.
  const [read, notify] = createSignal<void>(undefined, { equals: false });
  const radioChanges = { read, notify };

  // Sharing actual visibility keeps alwaysVisible lists registered while
  // closed.
  let generation = 0;

  const wrapInstance: WrapInstance = (render) => {
    // A portal may attach the new list before it cleans up the previous one.
    const current = ++generation;
    if (!isServer) {
      onCleanup(() => {
        if (current === generation) {
          setElement(undefined);
        }
      });
    }

    return (
      <MenuListHiddenContext value={hidden}>
        <MenuScopedContextProvider value={store()}>
          <MenuListRoleContext value={listRole}>
            <RadioGroupChangeContext value={radioChanges}>
              {props.wrapInstance ? props.wrapInstance(render) : render()}
            </RadioGroupChangeContext>
          </MenuListRoleContext>
        </MenuScopedContextProvider>
      </MenuListHiddenContext>
    );
  };

  const list = useComposite(
    merge(omit(props, "alwaysVisible", "typeahead"), {
      get store() {
        return store();
      },
      get composite() {
        return composite();
      },
      get id() {
        return props.id || fallback;
      },
      get ref() {
        return ref();
      },
      get role() {
        return props.role ?? (composite() ? "menu" : undefined);
      },
      get "aria-orientation"() {
        const value = orientation();

        return (
          props["aria-orientation"] ??
          (composite() && value !== "both" ? value : undefined)
        );
      },
      get "aria-labelledby"() {
        return props["aria-labelledby"] ?? label();
      },
      get hidden() {
        return props.hidden ?? hidden();
      },
      get style(): MenuListProps["style"] {
        const style = props.style;
        if (!hidden()) {
          return style;
        }
        if (typeof style === "string") {
          return `${style};display:none`;
        }

        return { ...style, display: "none" };
      },
      onKeyDown,
      wrapInstance,
    }),
  );

  return useCompositeTypeahead(
    merge(list, {
      get store() {
        return store();
      },
      get typeahead() {
        return props.typeahead ?? !store().combobox;
      },
    }),
  );
}

/** Renders a menu list without positioning it in a popup. */
export function MenuList<T extends ValidComponent = TagName>(
  props: MenuListProps<T>,
) {
  return createInstance(TagName, useMenuList(props as MenuListProps));
}

export interface MenuListOptions<T extends ValidComponent = TagName>
  extends
    CompositeOptions<T>,
    Pick<CompositeTypeaheadOptions<T>, "typeahead">,
    Pick<DisclosureContentOptions, "alwaysVisible"> {
  store?: MenuStore;
}
export type MenuListProps<T extends ValidComponent = TagName> = Props<
  T,
  MenuListOptions<T>
>;
