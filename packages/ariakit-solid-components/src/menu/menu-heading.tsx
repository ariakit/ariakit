import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import type { HovercardHeadingOptions } from "../hovercard/hovercard-heading.tsx";
import { useHovercardHeading } from "../hovercard/hovercard-heading.tsx";
import type { MenuStore } from "./menu-store.ts";

const TagName = "h1";
type TagName = typeof TagName;

export function useMenuHeading<T extends ValidComponent = TagName>(
  props?: MenuHeadingProps<T>,
): Props<T>;
export function useMenuHeading(props: MenuHeadingProps = {}) {
  return useHovercardHeading(props);
}

/** Renders a heading that labels the enclosing menu. */
export function MenuHeading<T extends ValidComponent = TagName>(
  props: MenuHeadingProps<T>,
) {
  return createInstance(TagName, useMenuHeading(props as MenuHeadingProps));
}

export interface MenuHeadingOptions<
  T extends ValidComponent = TagName,
> extends HovercardHeadingOptions<T> {
  store?: MenuStore;
}

export type MenuHeadingProps<T extends ValidComponent = TagName> = Props<
  T,
  MenuHeadingOptions<T>
>;
