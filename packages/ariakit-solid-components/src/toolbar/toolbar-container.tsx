import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import { useCompositeContainer } from "../composite/composite-container.tsx";
import type { CompositeContainerOptions } from "../composite/composite-container.tsx";
import { useToolbarContext } from "./toolbar-context.tsx";
import { useToolbarItem } from "./toolbar-item.tsx";
import type { ToolbarItemOptions } from "./toolbar-item.tsx";

const TagName = "div";
type TagName = typeof TagName;

export function useToolbarContainer<T extends ValidComponent = TagName>(
  props?: ToolbarContainerProps<T>,
): Props<T>;
export function useToolbarContainer(props: ToolbarContainerProps = {}) {
  const context = useToolbarContext();
  const store = () => props.store ?? context;
  const container = useCompositeContainer<TagName>(
    merge(props, {
      get store() {
        return store();
      },
    }),
  );

  return useToolbarItem<TagName>(
    merge(container, {
      get store() {
        return store();
      },
    }),
  );
}

/** Renders a toolbar item that can transfer focus to nested controls. */
export function ToolbarContainer<T extends ValidComponent = TagName>(
  props: ToolbarContainerProps<T>,
) {
  return createInstance(
    TagName,
    useToolbarContainer(props as ToolbarContainerProps),
  );
}

export interface ToolbarContainerOptions<T extends ValidComponent = TagName>
  extends ToolbarItemOptions<T>, Omit<CompositeContainerOptions<T>, "store"> {}

export type ToolbarContainerProps<T extends ValidComponent = TagName> = Props<
  T,
  ToolbarContainerOptions<T>
>;
