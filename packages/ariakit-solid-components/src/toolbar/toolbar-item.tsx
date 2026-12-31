import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import { useCompositeItem } from "../composite/composite-item.tsx";
import type { CompositeItemOptions } from "../composite/composite-item.tsx";
import { useToolbarContext } from "./toolbar-context.tsx";
import type { ToolbarStore } from "./toolbar-store.ts";

const TagName = "button";
type TagName = typeof TagName;

export function useToolbarItem<T extends ValidComponent = TagName>(
  props?: ToolbarItemProps<T>,
): Props<T>;
export function useToolbarItem(props: ToolbarItemProps = {}) {
  const context = useToolbarContext();

  return useCompositeItem<TagName>(
    merge(props, {
      get store() {
        return props.store ?? context;
      },
    }),
  );
}

/** Renders a button in a toolbar. */
export function ToolbarItem<T extends ValidComponent = TagName>(
  props: ToolbarItemProps<T>,
) {
  return createInstance(TagName, useToolbarItem(props as ToolbarItemProps));
}

export interface ToolbarItemOptions<
  T extends ValidComponent = TagName,
> extends CompositeItemOptions<T> {
  store?: ToolbarStore;
}

export type ToolbarItemProps<T extends ValidComponent = TagName> = Props<
  T,
  ToolbarItemOptions<T>
>;
