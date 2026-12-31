import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import type { PopoverDismissOptions } from "../popover/popover-dismiss.tsx";
import { usePopoverDismiss } from "../popover/popover-dismiss.tsx";
import { useHovercardScopedContext } from "./hovercard-context.tsx";
import type { HovercardStore } from "./hovercard-store.ts";

const TagName = "button";
type TagName = typeof TagName;

/** Returns props for a button that hides the hovercard. */
export function useHovercardDismiss<T extends ValidComponent = TagName>(
  props?: HovercardDismissProps<T>,
): Props<T>;
export function useHovercardDismiss(props: HovercardDismissProps = {}) {
  const context = useHovercardScopedContext();

  return usePopoverDismiss(
    merge(props, {
      get store() {
        return props.store ?? context;
      },
    }),
  );
}

/** Renders a button that hides the hovercard. */
export function HovercardDismiss<T extends ValidComponent = TagName>(
  props: HovercardDismissProps<T>,
) {
  return createInstance(
    TagName,
    useHovercardDismiss(props as HovercardDismissProps),
  );
}

export interface HovercardDismissOptions<
  T extends ValidComponent = TagName,
> extends PopoverDismissOptions<T> {
  /** Defaults to the enclosing hovercard's store. */
  store?: HovercardStore;
}

export type HovercardDismissProps<T extends ValidComponent = TagName> = Props<
  T,
  HovercardDismissOptions<T>
>;
