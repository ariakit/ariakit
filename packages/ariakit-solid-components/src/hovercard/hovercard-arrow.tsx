import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import type { PopoverArrowOptions } from "../popover/popover-arrow.tsx";
import { usePopoverArrow } from "../popover/popover-arrow.tsx";
import { useHovercardContext } from "./hovercard-context.tsx";
import type { HovercardStore } from "./hovercard-store.ts";

const TagName = "div";
type TagName = typeof TagName;

/** Returns props for an arrow pointing to the hovercard anchor. */
export function useHovercardArrow<T extends ValidComponent = TagName>(
  props?: HovercardArrowProps<T>,
): Props<T>;
export function useHovercardArrow(props: HovercardArrowProps = {}) {
  const context = useHovercardContext();

  return usePopoverArrow(
    merge(props, {
      get store() {
        return props.store ?? context;
      },
    }),
  );
}

/** Renders an arrow pointing to the hovercard anchor. */
export function HovercardArrow<T extends ValidComponent = TagName>(
  props: HovercardArrowProps<T>,
) {
  return createInstance(
    TagName,
    useHovercardArrow(props as HovercardArrowProps),
  );
}

export interface HovercardArrowOptions<
  T extends ValidComponent = TagName,
> extends PopoverArrowOptions<T> {
  store?: HovercardStore;
}

export type HovercardArrowProps<T extends ValidComponent = TagName> = Props<
  T,
  HovercardArrowOptions<T>
>;
