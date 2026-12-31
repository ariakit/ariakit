import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import type { DialogHeadingOptions } from "../dialog/dialog-heading.tsx";
import { useDialogHeading } from "../dialog/dialog-heading.tsx";
import type { PopoverStore } from "./popover-store.ts";

const TagName = "h1";
type TagName = typeof TagName;

/** Returns props for a heading that labels the enclosing popover. */
export function usePopoverHeading<T extends ValidComponent = TagName>(
  props?: PopoverHeadingProps<T>,
): Props<T>;
export function usePopoverHeading(props: PopoverHeadingProps = {}) {
  return useDialogHeading(props);
}

/** Renders a heading that labels the enclosing popover. */
export function PopoverHeading<T extends ValidComponent = TagName>(
  props: PopoverHeadingProps<T>,
) {
  return createInstance(
    TagName,
    usePopoverHeading(props as PopoverHeadingProps),
  );
}

export interface PopoverHeadingOptions<
  T extends ValidComponent = TagName,
> extends DialogHeadingOptions<T> {
  /**
   * Accepted for composition. The enclosing popover supplies the association.
   */
  store?: PopoverStore;
}

export type PopoverHeadingProps<T extends ValidComponent = TagName> = Props<
  T,
  PopoverHeadingOptions<T>
>;
