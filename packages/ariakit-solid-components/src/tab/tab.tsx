import { useStoreState } from "@ariakit/solid-store";
import { callEvent, createInstance } from "@ariakit/solid-utils";
import type { Props, RenderProp } from "@ariakit/solid-utils";
import { disabledFromProps } from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { createUniqueId, merge } from "solid-js";
import {
  CompositeItem,
  useCompositeItem,
} from "../composite/composite-item.tsx";
import type { CompositeItemOptions } from "../composite/composite-item.tsx";
import { useTabStoreSource } from "./tab-context.tsx";
import type { TabStore } from "./tab-store.ts";

const TagName = "button";
type TagName = typeof TagName;

/** Returns live props for a selectable tab. */
export function useTab<T extends ValidComponent = TagName>(
  props?: TabProps<T>,
): Props<T>;
export function useTab(props: TabProps = {}) {
  const store = useTabStoreSource(props, "Tab");
  const defaultId = createUniqueId();
  const id = () => props.id || defaultId;

  const selected = useStoreState(
    store,
    ["selectedId"],
    (state) => state.selectedId === id(),
  );

  const panelId = useStoreState(
    () => store().panels,
    ["items"],
    () => store().panel(id())?.id,
  );

  const accessible = () => selected() || (props.accessibleWhenDisabled ?? true);

  const getItem: NonNullable<TabOptions["getItem"]> = (item) => {
    const next = { ...item, dimmed: disabledFromProps(props) };
    return props.getItem ? props.getItem(next) : next;
  };

  const onClick: JSX.EventHandler<HTMLButtonElement, MouseEvent> = (event) => {
    callEvent(props.onClick, event);
    if (!event.defaultPrevented) {
      store().setSelectedId(id());
    }
  };

  // A vertical composite containing a horizontal tab list gets a single stop:
  // the active tab, or the selected tab when focus is in a panel.
  const register = useStoreState(
    () => (store().composite ? store() : undefined),
    ["activeId", "items", "selectedId"],
    (state) => {
      if (!state) return false;
      if (state.activeId === id()) return true;
      return state.selectedId === id() && !store().item(state.activeId);
    },
  );

  const virtual = useStoreState(
    () => store().combobox ?? store().composite,
    "virtualFocus",
  );
  const parentProps = {
    get rowId() {
      return props.rowId;
    },
    get accessibleWhenDisabled() {
      return accessible();
    },
    get shouldRegisterItem() {
      return register() && props.shouldRegisterItem;
    },
  };

  const renderCombobox: RenderProp<TagName> = (html) => (
    <CompositeItem
      {...html}
      disabled={html.disabled === "" || html.disabled}
      {...parentProps}
      store={store().combobox ?? undefined}
      render={props.render}
    />
  );

  const renderComposite: RenderProp<TagName> = (html) => (
    <CompositeItem
      {...html}
      disabled={html.disabled === "" || html.disabled}
      {...parentProps}
      store={store().composite ?? undefined}
      render={
        store().combobox && store().combobox !== store().composite
          ? renderCombobox
          : props.render
      }
    />
  );

  return useCompositeItem<TagName>(
    merge(props, {
      get store() {
        return store();
      },
      get id() {
        return id();
      },
      get role() {
        return props.role ?? ("tab" as const);
      },
      get "aria-selected"() {
        return props["aria-selected"] ?? (selected() ? "true" : "false");
      },
      get "aria-controls"() {
        return props["aria-controls"] ?? panelId();
      },
      get tabindex() {
        return virtual() ? -1 : props.tabindex;
      },
      get accessibleWhenDisabled() {
        return accessible();
      },
      get render() {
        return store().composite ? renderComposite : props.render;
      },
      getItem,
      onClick,
    }),
  );
}

/** Renders a tab inside a TabList. */
export function Tab<T extends ValidComponent = TagName>(props: TabProps<T>) {
  return createInstance(TagName, useTab(props as TabProps));
}

export interface TabOptions<
  T extends ValidComponent = TagName,
> extends CompositeItemOptions<T> {
  store?: TabStore;
  /** Defaults to true. A selected tab always stays accessible. */
  accessibleWhenDisabled?: boolean;
}

export type TabProps<T extends ValidComponent = TagName> = Props<
  T,
  TabOptions<T>
>;
