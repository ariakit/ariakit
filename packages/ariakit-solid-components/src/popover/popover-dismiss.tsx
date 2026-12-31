import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import type { DialogDismissOptions } from "../dialog/dialog-dismiss.tsx";
import { useDialogDismiss } from "../dialog/dialog-dismiss.tsx";
import { usePopoverScopedContext } from "./popover-context.tsx";
import type { PopoverStore } from "./popover-store.ts";

const TagName = "button";
type TagName = typeof TagName;

/** Returns props for a button that hides the popover. */
export function usePopoverDismiss<T extends ValidComponent = TagName>(
  props?: PopoverDismissProps<T>,
): Props<T>;
export function usePopoverDismiss(props: PopoverDismissProps = {}) {
  const context = usePopoverScopedContext();

  return useDialogDismiss(
    merge(props, {
      get store() {
        return props.store ?? context;
      },
    }),
  );
}

/** Renders a button that hides the popover. */
export function PopoverDismiss<T extends ValidComponent = TagName>(
  props: PopoverDismissProps<T>,
) {
  return createInstance(
    TagName,
    usePopoverDismiss(props as PopoverDismissProps),
  );
}

export interface PopoverDismissOptions<
  T extends ValidComponent = TagName,
> extends DialogDismissOptions<T> {
  /** Defaults to the enclosing popover's store. */
  store?: PopoverStore;
}

export type PopoverDismissProps<T extends ValidComponent = TagName> = Props<
  T,
  PopoverDismissOptions<T>
>;
