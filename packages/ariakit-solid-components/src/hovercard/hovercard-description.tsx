import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import type { PopoverDescriptionOptions } from "../popover/popover-description.tsx";
import { usePopoverDescription } from "../popover/popover-description.tsx";
import type { HovercardStore } from "./hovercard-store.ts";

const TagName = "p";
type TagName = typeof TagName;

/** Returns props for a description for the enclosing hovercard. */
export function useHovercardDescription<T extends ValidComponent = TagName>(
  props?: HovercardDescriptionProps<T>,
): Props<T>;
export function useHovercardDescription(props: HovercardDescriptionProps = {}) {
  return usePopoverDescription(props);
}

/** Renders a description for the enclosing hovercard. */
export function HovercardDescription<T extends ValidComponent = TagName>(
  props: HovercardDescriptionProps<T>,
) {
  return createInstance(
    TagName,
    useHovercardDescription(props as HovercardDescriptionProps),
  );
}

export interface HovercardDescriptionOptions<
  T extends ValidComponent = TagName,
> extends PopoverDescriptionOptions<T> {
  /**
   * Accepted for composition. The enclosing hovercard supplies the association.
   */
  store?: HovercardStore;
}

export type HovercardDescriptionProps<T extends ValidComponent = TagName> =
  Props<T, HovercardDescriptionOptions<T>>;
