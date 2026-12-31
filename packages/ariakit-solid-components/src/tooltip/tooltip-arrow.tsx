import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import { invariant } from "@ariakit/utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import type { PopoverArrowOptions } from "../popover/popover-arrow.tsx";
import { usePopoverArrow } from "../popover/popover-arrow.tsx";
import { useTooltipContext } from "./tooltip-context.tsx";
import type { TooltipStore } from "./tooltip-store.ts";

const TagName = "div";
type TagName = typeof TagName;

/** Returns props for an arrow pointing to the tooltip anchor. */
export function useTooltipArrow<T extends ValidComponent = TagName>(
  props?: TooltipArrowProps<T>,
): Props<T>;
export function useTooltipArrow(props: TooltipArrowProps = {}) {
  const context = useTooltipContext();

  return usePopoverArrow(
    merge(props, {
      get store() {
        const store = props.store ?? context;
        invariant(
          store,
          process.env.NODE_ENV !== "production" &&
            "TooltipArrow must be wrapped in a Tooltip component.",
        );

        return store;
      },
      get size() {
        return props.size ?? 16;
      },
    }),
  );
}

/** Renders an arrow pointing to the tooltip anchor. */
export function TooltipArrow<T extends ValidComponent = TagName>(
  props: TooltipArrowProps<T>,
) {
  return createInstance(TagName, useTooltipArrow(props as TooltipArrowProps));
}

export interface TooltipArrowOptions<
  T extends ValidComponent = TagName,
> extends PopoverArrowOptions<T> {
  store?: TooltipStore;
}

export type TooltipArrowProps<T extends ValidComponent = TagName> = Props<
  T,
  TooltipArrowOptions<T>
>;
