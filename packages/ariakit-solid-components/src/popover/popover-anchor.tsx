import { createInstance } from "@ariakit/solid-utils";
import type { Options, Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge, omit } from "solid-js";
import { usePopoverRef } from "./__ref.ts";
import { usePopoverProviderContext } from "./popover-context.tsx";
import type { PopoverStore } from "./popover-store.ts";

const TagName = "div";
type TagName = typeof TagName;

/** Returns props for an element that overrides the disclosure anchor. */
export function usePopoverAnchor<T extends ValidComponent = TagName>(
  props?: PopoverAnchorProps<T>,
): Props<T>;
export function usePopoverAnchor(props: PopoverAnchorProps = {}) {
  const context = usePopoverProviderContext();
  const ref = usePopoverRef(
    props,
    () => props.store ?? context,
    "anchorElement",
  );

  return merge(omit(props, "store"), ref);
}

/** Renders the element relative to which the popover is positioned. */
export function PopoverAnchor<T extends ValidComponent = TagName>(
  props: PopoverAnchorProps<T>,
) {
  return createInstance(TagName, usePopoverAnchor(props as PopoverAnchorProps));
}

export interface PopoverAnchorOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {
  /** Defaults to the nearest PopoverProvider's store. */
  store?: PopoverStore;
}

export type PopoverAnchorProps<T extends ValidComponent = TagName> = Props<
  T,
  PopoverAnchorOptions<T>
>;
