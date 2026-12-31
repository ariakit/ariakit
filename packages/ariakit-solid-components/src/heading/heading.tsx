import { createInstance, createMergedRef } from "@ariakit/solid-utils";
import type { HTMLProps, Options, Props } from "@ariakit/solid-utils";
import { dynamic } from "@solidjs/web";
import type { ValidComponent } from "@solidjs/web";
import { createSignal, merge, useContext } from "solid-js";
import { HeadingContext } from "./heading-context.tsx";
import type { HeadingLevels } from "./utils.ts";

const TagName = "h1";
type TagName = `h${HeadingLevels}`;

/**
 * Returns props for a heading at the closest `HeadingLevel`.
 * @see https://ariakit.com/components/heading
 */
export function useHeading<T extends ValidComponent = TagName>(
  props?: HeadingProps<T>,
): HTMLProps<T, HeadingOptions<T>>;
export function useHeading(props: HeadingProps = {}) {
  const contextLevel = useContext(HeadingContext);
  const level = () => contextLevel() || 1;
  const NativeHeading = dynamic(() => `h${level()}` as const);
  const [isNative, setIsNative] = createSignal(true);
  const ref = createMergedRef(props, (element: HTMLHeadingElement) => {
    setIsNative(/^h[1-6]$/i.test(element.tagName));
  });

  return merge(props, {
    get render() {
      return props.render ?? NativeHeading;
    },
    get role() {
      return props.role ?? (isNative() ? undefined : "heading");
    },
    get "aria-level"() {
      return props["aria-level"] ?? (isNative() ? undefined : level());
    },
    get ref() {
      return ref();
    },
  });
}

/**
 * Renders the native heading for the closest `HeadingLevel`. When rendering a
 * non-heading element, sets its role and `aria-level` instead.
 * @see https://ariakit.com/components/heading
 */
export function Heading(props: HeadingProps) {
  return createInstance(TagName, useHeading(props));
}

export interface HeadingOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {}

export type HeadingProps<T extends ValidComponent = TagName> = Props<
  T,
  HeadingOptions<T>
>;
