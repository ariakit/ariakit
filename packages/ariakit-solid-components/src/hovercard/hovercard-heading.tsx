import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import type { PopoverHeadingOptions } from "../popover/popover-heading.tsx";
import { usePopoverHeading } from "../popover/popover-heading.tsx";
import type { HovercardStore } from "./hovercard-store.ts";

const TagName = "h1";
type TagName = typeof TagName;

/** Returns props for a heading that labels the enclosing hovercard. */
export function useHovercardHeading<T extends ValidComponent = TagName>(
  props?: HovercardHeadingProps<T>,
): Props<T>;
export function useHovercardHeading(props: HovercardHeadingProps = {}) {
  return usePopoverHeading(props);
}

/** Renders a heading that labels the enclosing hovercard. */
export function HovercardHeading<T extends ValidComponent = TagName>(
  props: HovercardHeadingProps<T>,
) {
  return createInstance(
    TagName,
    useHovercardHeading(props as HovercardHeadingProps),
  );
}

export interface HovercardHeadingOptions<
  T extends ValidComponent = TagName,
> extends PopoverHeadingOptions<T> {
  /**
   * Accepted for composition. The enclosing hovercard supplies the association.
   */
  store?: HovercardStore;
}

export type HovercardHeadingProps<T extends ValidComponent = TagName> = Props<
  T,
  HovercardHeadingOptions<T>
>;
