import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import { useCompositeSeparator } from "../composite/composite-separator.tsx";
import type { CompositeSeparatorOptions } from "../composite/composite-separator.tsx";
import { useToolbarContext } from "./toolbar-context.tsx";
import type { ToolbarStore } from "./toolbar-store.ts";

const TagName = "hr";
type TagName = typeof TagName;

export function useToolbarSeparator<T extends ValidComponent = TagName>(
  props?: ToolbarSeparatorProps<T>,
): Props<T>;
export function useToolbarSeparator(props: ToolbarSeparatorProps = {}) {
  const context = useToolbarContext();

  return useCompositeSeparator<TagName>(
    merge(props, {
      get store() {
        return props.store ?? context;
      },
    }),
  );
}

/** Renders a divider perpendicular to the toolbar by default. */
export function ToolbarSeparator<T extends ValidComponent = TagName>(
  props: ToolbarSeparatorProps<T>,
) {
  return createInstance(
    TagName,
    useToolbarSeparator(props as ToolbarSeparatorProps),
  );
}

export interface ToolbarSeparatorOptions<
  T extends ValidComponent = TagName,
> extends CompositeSeparatorOptions<T> {
  store?: ToolbarStore;
}

export type ToolbarSeparatorProps<T extends ValidComponent = TagName> = Props<
  T,
  ToolbarSeparatorOptions<T>
>;
