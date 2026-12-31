import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import type { DialogDescriptionOptions } from "../dialog/dialog-description.tsx";
import { useDialogDescription } from "../dialog/dialog-description.tsx";
import type { PopoverStore } from "./popover-store.ts";

const TagName = "p";
type TagName = typeof TagName;

/** Returns props for a description for the enclosing popover. */
export function usePopoverDescription<T extends ValidComponent = TagName>(
  props?: PopoverDescriptionProps<T>,
): Props<T>;
export function usePopoverDescription(props: PopoverDescriptionProps = {}) {
  return useDialogDescription(props);
}

/** Renders a description for the enclosing popover. */
export function PopoverDescription<T extends ValidComponent = TagName>(
  props: PopoverDescriptionProps<T>,
) {
  return createInstance(
    TagName,
    usePopoverDescription(props as PopoverDescriptionProps),
  );
}

export interface PopoverDescriptionOptions<
  T extends ValidComponent = TagName,
> extends DialogDescriptionOptions<T> {
  /**
   * Accepted for composition. The enclosing popover supplies the association.
   */
  store?: PopoverStore;
}

export type PopoverDescriptionProps<T extends ValidComponent = TagName> = Props<
  T,
  PopoverDescriptionOptions<T>
>;
