import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import type { HovercardDescriptionOptions } from "../hovercard/hovercard-description.tsx";
import { useHovercardDescription } from "../hovercard/hovercard-description.tsx";
import type { MenuStore } from "./menu-store.ts";

const TagName = "p";
type TagName = typeof TagName;

export function useMenuDescription<T extends ValidComponent = TagName>(
  props?: MenuDescriptionProps<T>,
): Props<T>;
export function useMenuDescription(props: MenuDescriptionProps = {}) {
  return useHovercardDescription(props);
}

/** Renders a description for the enclosing menu. */
export function MenuDescription<T extends ValidComponent = TagName>(
  props: MenuDescriptionProps<T>,
) {
  return createInstance(
    TagName,
    useMenuDescription(props as MenuDescriptionProps),
  );
}

export interface MenuDescriptionOptions<
  T extends ValidComponent = TagName,
> extends HovercardDescriptionOptions<T> {
  store?: MenuStore;
}

export type MenuDescriptionProps<T extends ValidComponent = TagName> = Props<
  T,
  MenuDescriptionOptions<T>
>;
