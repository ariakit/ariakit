import { createInstance } from "@ariakit/solid-utils";
import type { HTMLProps, Options, Props } from "@ariakit/solid-utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";

const TagName = "span";
type TagName = typeof TagName;

const hiddenStyle = {
  "border-width": "0px",
  "clip-path": "inset(50%)",
  height: "1px",
  margin: "-1px",
  overflow: "hidden",
  padding: "0px",
  position: "absolute",
  "white-space": "nowrap",
  width: "1px",
} satisfies JSX.CSSProperties;

/**
 * Returns styles to visually hide an element while keeping it accessible to
 * screen readers.
 */
export function getVisuallyHiddenStyle(
  style?: VisuallyHiddenProps["style"],
): JSX.CSSProperties | string {
  if (typeof style === "string") {
    const defaults = Object.entries(hiddenStyle)
      .map(([key, value]) => `${key}:${value};`)
      .join("");
    return defaults + style;
  }

  return { ...hiddenStyle, ...style };
}

/**
 * Returns props to visually hide an element while keeping it accessible.
 * @see https://ariakit.com/components/visually-hidden
 */
export function useVisuallyHidden<T extends ValidComponent = TagName>(
  props?: VisuallyHiddenProps<T>,
): HTMLProps<T, VisuallyHiddenOptions<T>>;
export function useVisuallyHidden(props: VisuallyHiddenProps = {}) {
  return merge(props, {
    get style() {
      return getVisuallyHiddenStyle(props.style);
    },
  });
}

/**
 * Renders an element that's visually hidden, but still accessible to screen
 * readers.
 * @see https://ariakit.com/components/visually-hidden
 * @example
 * ```jsx
 * <a href="#">
 *   Learn more<VisuallyHidden> about the Solar System</VisuallyHidden>.
 * </a>
 * ```
 */
export function VisuallyHidden(props: VisuallyHiddenProps) {
  return createInstance(TagName, useVisuallyHidden(props));
}

export interface VisuallyHiddenOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {}

export type VisuallyHiddenProps<T extends ValidComponent = TagName> = Props<
  T,
  VisuallyHiddenOptions<T>
>;
