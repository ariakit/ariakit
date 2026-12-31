import { createInstance } from "@ariakit/solid-utils";
import type { HTMLProps, Options, Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge, omit } from "solid-js";

const TagName = "hr";
type TagName = typeof TagName;

/**
 * Returns props to create a `Separator` component.
 * @see https://ariakit.com/components/separator
 */
export function useSeparator<T extends ValidComponent = TagName>(
  props?: SeparatorProps<T>,
): HTMLProps<T, SeparatorOptions<T>>;
export function useSeparator(props: SeparatorProps = {}) {
  return merge(omit(props, "orientation"), {
    get role() {
      return props.role ?? "separator";
    },
    get "aria-orientation"() {
      return props["aria-orientation"] ?? props.orientation ?? "horizontal";
    },
  });
}

/**
 * Renders a separator element.
 * @see https://ariakit.com/components/separator
 * @example
 * ```jsx
 * <Separator orientation="horizontal" />
 * ```
 */
export function Separator(props: SeparatorProps) {
  return createInstance(TagName, useSeparator(props));
}

export interface SeparatorOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {
  /**
   * The orientation of the separator.
   * @default "horizontal"
   */
  orientation?: "horizontal" | "vertical";
}

export type SeparatorProps<T extends ValidComponent = TagName> = Props<
  T,
  SeparatorOptions<T>
>;
