import { useStoreState } from "@ariakit/solid-store";
import { callEvent, createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { merge, omit } from "solid-js";
import type { PopoverOptions } from "../popover/popover.tsx";
import { usePopover } from "../popover/popover.tsx";
import type { CompositeOverflowStore } from "./composite-overflow-store.ts";
import { callFocusEvent } from "./utils.ts";

const TagName = "div";
type TagName = typeof TagName;

export function useCompositeOverflow<T extends ValidComponent = TagName>(
  props: CompositeOverflowProps<T>,
): Props<T>;
export function useCompositeOverflow(props: CompositeOverflowProps) {
  const mounted = useStoreState(() => props.store, "mounted");

  const onFocusIn: JSX.FocusEventHandler<HTMLDivElement, FocusEvent> = (
    event,
  ) => {
    callEvent(props.onFocusIn, event);
    if (!callFocusEvent(props.onFocus, event)) {
      props.store.show();
    }
  };

  const wrapper = merge(() => props.wrapperProps ?? {}, {
    get style() {
      const style = props.wrapperProps?.style;
      // Keep items focusable while hidden so arrow navigation can reveal them.
      if (mounted()) {
        return style;
      }
      if (typeof style === "string") {
        return `opacity:0;pointer-events:none;${style}`;
      }

      return { opacity: 0, "pointer-events": "none" as const, ...style };
    },
  });

  return usePopover<TagName>(
    merge(
      {
        role: "presentation" as const,
        focusable: false,
        alwaysVisible: true,
        portal: false,
      },
      omit(props, "onFocus"),
      {
        wrapperProps: wrapper,
        onFocusIn,
      },
    ),
  );
}

/** Renders overflow items in a popover that opens on focus. */
export function CompositeOverflow<T extends ValidComponent = TagName>(
  props: CompositeOverflowProps<T>,
) {
  return createInstance(
    TagName,
    useCompositeOverflow(props as CompositeOverflowProps),
  );
}

export interface CompositeOverflowOptions<
  T extends ValidComponent = TagName,
> extends PopoverOptions<T> {
  store: CompositeOverflowStore;
}

export type CompositeOverflowProps<T extends ValidComponent = TagName> = Props<
  T,
  CompositeOverflowOptions<T>
>;
