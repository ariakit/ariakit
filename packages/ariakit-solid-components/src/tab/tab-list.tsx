import { useStoreState } from "@ariakit/solid-store";
import { createInstance } from "@ariakit/solid-utils";
import type { Props, WrapInstance } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import { useComposite } from "../composite/composite.tsx";
import type { CompositeOptions } from "../composite/composite.tsx";
import { TabScopedContextProvider, useTabStoreSource } from "./tab-context.tsx";
import type { TabStore } from "./tab-store.ts";

const TagName = "div";
type TagName = typeof TagName;

/** Returns props for a composite list of tabs. */
export function useTabList<T extends ValidComponent = TagName>(
  props?: TabListProps<T>,
): Props<T>;
export function useTabList(props: TabListProps = {}) {
  const store = useTabStoreSource(props, "TabList");
  const orientation = useStoreState(store, "orientation");

  const wrapInstance: WrapInstance = (render) => (
    <TabScopedContextProvider value={store()}>
      {props.wrapInstance ? props.wrapInstance(render) : render()}
    </TabScopedContextProvider>
  );

  return useComposite<TagName>(
    merge(props, {
      get store() {
        return store();
      },
      get focusable() {
        return props.focusable ?? (store().composite ? false : undefined);
      },
      get role() {
        return props.role ?? ("tablist" as const);
      },
      get "aria-orientation"() {
        const value = orientation();
        return (
          props["aria-orientation"] ?? (value === "both" ? undefined : value)
        );
      },
      wrapInstance,
    }),
  );
}

/** Renders a tab list with roving focus and keyboard navigation. */
export function TabList<T extends ValidComponent = TagName>(
  props: TabListProps<T>,
) {
  return createInstance(TagName, useTabList(props as TabListProps));
}

export interface TabListOptions<
  T extends ValidComponent = TagName,
> extends CompositeOptions<T> {
  store?: TabStore;
}

export type TabListProps<T extends ValidComponent = TagName> = Props<
  T,
  TabListOptions<T>
>;
