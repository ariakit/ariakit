import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import { useToolbarItem } from "./toolbar-item.tsx";
import type { ToolbarItemOptions } from "./toolbar-item.tsx";

const TagName = "input";
type TagName = typeof TagName;

export function useToolbarInput<T extends ValidComponent = TagName>(
  props?: ToolbarInputProps<T>,
): Props<T>;
export function useToolbarInput(props: ToolbarInputProps = {}) {
  // Supply the input default before Command can apply a button type.
  return useToolbarItem<TagName>(
    merge(props, {
      get type() {
        return props.type ?? (props.render ? undefined : "text");
      },
    }),
  );
}

/** Renders an input that participates in toolbar navigation. */
export function ToolbarInput<T extends ValidComponent = TagName>(
  props: ToolbarInputProps<T>,
) {
  return createInstance(TagName, useToolbarInput(props as ToolbarInputProps));
}

export interface ToolbarInputOptions<
  T extends ValidComponent = TagName,
> extends ToolbarItemOptions<T> {}

export type ToolbarInputProps<T extends ValidComponent = TagName> = Props<
  T,
  ToolbarInputOptions<T>
>;
