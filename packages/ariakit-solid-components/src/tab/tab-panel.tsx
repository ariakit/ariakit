import { useStoreState } from "@ariakit/solid-store";
import {
  callEvent,
  createInstance,
  createMergedRef,
} from "@ariakit/solid-utils";
import type { Props, WrapInstance } from "@ariakit/solid-utils";
import { getFirstTabbableIn } from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import {
  createEffect,
  createSignal,
  createUniqueId,
  merge,
  omit,
  onCleanup,
  untrack,
} from "solid-js";
import { useCollectionItem } from "../collection/collection-item.tsx";
import type { CollectionItemOptions } from "../collection/collection-item.tsx";
import { useDisclosureContent } from "../disclosure/disclosure-content.tsx";
import type { DisclosureContentOptions } from "../disclosure/disclosure-content.tsx";
import { createDisclosureStore } from "../disclosure/disclosure-store.ts";
import { useFocusable } from "../focusable/focusable.tsx";
import type { FocusableOptions } from "../focusable/focusable.tsx";
import { TabScopedContextProvider, useTabStoreSource } from "./tab-context.tsx";
import type { TabStore } from "./tab-store.ts";

const TagName = "div";
type TagName = typeof TagName;

function getScrollElement(
  panel: HTMLElement,
  target: TabPanelOptions["scrollElement"],
) {
  if (!target) {
    return panel;
  }
  if (typeof target === "function") {
    return target(panel);
  }
  if ("current" in target) {
    return target.current;
  }

  return target;
}

/** Returns props for a tab panel associated by tab ID or collection order. */
export function useTabPanel<T extends ValidComponent = TagName>(
  props?: TabPanelProps<T>,
): Props<T>;
export function useTabPanel(props: TabPanelProps = {}) {
  const store = useTabStoreSource(props, "TabPanel");
  const [element, setElement] = createSignal<HTMLDivElement | undefined>(
    undefined,
    { ownedWrite: true },
  );
  const ref = createMergedRef(props, setElement);
  const defaultId = createUniqueId();
  const id = () => props.id || defaultId;

  const tabId = useStoreState(
    () => (props.tabId ? undefined : store().panels),
    ["items"],
    () => props.tabId || store().panels.item(id())?.tabId,
  );

  const open = useStoreState(
    store,
    ["selectedId"],
    (state) => !!tabId() && state.selectedId === tabId(),
  );

  const disclosure = createDisclosureStore({
    get open() {
      return open();
    },
  });

  const mounted = useStoreState(disclosure, "mounted");

  // A single mounted panel may show many tabs, each with its own scroll offset.
  let positions: Map<string, [number, number]> | undefined;

  createEffect(
    () => ({
      panel: mounted() ? element() : undefined,
      key: tabId(),
      restore: props.scrollRestoration,
      target: props.scrollElement,
    }),
    ({ panel, key, restore, target }) => {
      if (!panel) return;
      if (!restore) return;

      const node = untrack(() => getScrollElement(panel, target));
      if (!node) return;

      if (restore === "reset") {
        node.scroll(0, 0);
        return;
      }
      if (!key) return;

      positions ??= new Map();
      const [x, y] = positions.get(key) ?? [0, 0];
      node.scroll(x, y);

      const save = () => positions?.set(key, [node.scrollLeft, node.scrollTop]);
      node.addEventListener("scroll", save);
      return () => node.removeEventListener("scroll", save);
    },
  );

  // Check after the new children render, including when one panel is reused.
  const [hasTabbable, setHasTabbable] = createSignal(false);

  createEffect(
    () => ({ node: mounted() ? element() : undefined, tabId: tabId() }),
    ({ node }) => {
      if (node) {
        setHasTabbable(!!getFirstTabbableIn(node));
      }
    },
  );

  const getItem: NonNullable<TabPanelOptions["getItem"]> = (item) => {
    const next = { ...item, id: id(), tabId: props.tabId };
    return props.getItem ? props.getItem(next) : next;
  };

  const onKeyDown: JSX.EventHandler<HTMLDivElement, KeyboardEvent> = (
    event,
  ) => {
    callEvent(props.onKeyDown, event);
    const tab = store();
    if (event.defaultPrevented) return;
    if (!tab.composite) return;

    const keyMap = {
      ArrowLeft: tab.previous,
      ArrowRight: tab.next,
      Home: tab.first,
      End: tab.last,
    };
    const action = keyMap[event.key as keyof typeof keyMap];
    if (!action) return;

    const next = action({ activeId: tab.getState().selectedId });
    if (!next) return;

    event.preventDefault();
    tab.move(next);
  };

  const wrapInstance: WrapInstance = (render) => {
    // A Role consuming the hook can unmount while its scroll target survives.
    onCleanup(() => setElement(undefined));

    return (
      <TabScopedContextProvider value={store()}>
        {props.wrapInstance ? props.wrapInstance(render) : render()}
      </TabScopedContextProvider>
    );
  };

  const rest = omit(
    props,
    "store",
    "tabId",
    "scrollRestoration",
    "scrollElement",
    "unmountOnHide",
    "getItem",
    "shouldRegisterItem",
    "alwaysVisible",
    "unstable_otherElement",
  );

  const focusable = useFocusable<TagName>(
    merge(rest, {
      get id() {
        return id();
      },
      get role() {
        return props.role ?? ("tabpanel" as const);
      },
      get "aria-labelledby"() {
        return (
          props["aria-labelledby"] ??
          (props["aria-label"] != null ? undefined : tabId() || undefined)
        );
      },
      get focusable() {
        return props.focusable ?? (!store().composite && !hasTabbable());
      },
      get children() {
        return props.unmountOnHide && !mounted() ? null : props.children;
      },
      get ref() {
        return ref();
      },
      onKeyDown,
      wrapInstance,
    }),
  );

  const content = useDisclosureContent<TagName>(
    merge(focusable, {
      store: disclosure,
      get alwaysVisible() {
        return props.alwaysVisible;
      },
      get unstable_otherElement() {
        return props.unstable_otherElement;
      },
    }),
  );

  return useCollectionItem<TagName>(
    merge(content, {
      get store() {
        return store().panels;
      },
      get shouldRegisterItem() {
        return props.shouldRegisterItem;
      },
      getItem,
    }),
  );
}

/** Renders a panel controlled by the corresponding tab. */
export function TabPanel<T extends ValidComponent = TagName>(
  props: TabPanelProps<T>,
) {
  return createInstance(TagName, useTabPanel(props as TabPanelProps));
}

export interface TabPanelOptions<T extends ValidComponent = TagName>
  extends
    FocusableOptions<T>,
    Omit<CollectionItemOptions<T>, "store">,
    Omit<DisclosureContentOptions<T>, "store"> {
  store?: TabStore;
  /** Defaults to the tab at the same position in the tab list. */
  tabId?: string | null;
  /** Restore scroll offsets per tab, or reset on each activation. */
  scrollRestoration?: boolean | "reset";
  /** Defaults to the panel element itself. */
  scrollElement?:
    | HTMLElement
    | { current: HTMLElement | null }
    | ((panel: HTMLElement) => HTMLElement | null);
}

export type TabPanelProps<T extends ValidComponent = TagName> = Props<
  T,
  TabPanelOptions<T>
>;
