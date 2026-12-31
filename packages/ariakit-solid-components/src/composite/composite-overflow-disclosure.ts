import {
  callEvent,
  createInstance,
  createMergedRef,
} from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import { sync } from "@ariakit/store";
import type { JSX, ValidComponent } from "@solidjs/web";
import { createRenderEffect, createSignal, merge, omit } from "solid-js";
import type { PopoverDisclosureOptions } from "../popover/popover-disclosure.tsx";
import { usePopoverDisclosure } from "../popover/popover-disclosure.tsx";
import type { CompositeItemOptions } from "./composite-item.tsx";
import { useCompositeItem } from "./composite-item.tsx";
import type { CompositeOverflowStore } from "./composite-overflow-store.ts";

const TagName = "button";
type TagName = typeof TagName;
type FocusHandler = JSX.FocusEventHandler<HTMLButtonElement, FocusEvent>;

export function useCompositeOverflowDisclosure<
  T extends ValidComponent = TagName,
>(props: CompositeOverflowDisclosureProps<T>): Props<T>;
export function useCompositeOverflowDisclosure(
  props: CompositeOverflowDisclosureProps,
) {
  const [element, setElement] = createSignal<HTMLButtonElement>();
  const ref = createMergedRef(props, setElement);
  const [focused, setFocused] = createSignal(false);

  createRenderEffect(
    () => ({ store: props.store, node: element() }),
    ({ store, node }) => {
      if (!node) return;
      return sync(store, ["disclosureElement"], () => {
        store.setDisclosureElement(node);
      });
    },
  );

  const onFocus: FocusHandler = (event) => {
    callEvent(props.onFocus, event);
    if (!event.defaultPrevented) {
      setFocused(true);
    }
  };

  const onBlur: FocusHandler = (event) => {
    callEvent(props.onBlur, event);
    if (!event.defaultPrevented) {
      setFocused(false);
    }
  };

  // The item belongs to the surrounding composite, while the disclosure
  // controls the overflow popover.
  const item = useCompositeItem<TagName>(
    merge(omit(props, "store"), {
      get "aria-hidden"() {
        return props["aria-hidden"] ?? (focused() ? "false" : "true");
      },
      get ref() {
        return ref();
      },
      get shouldRegisterItem() {
        return focused();
      },
      onFocus,
      onBlur,
    }),
  );

  return usePopoverDisclosure<TagName>(
    merge(omit(item, "disabled"), {
      get disabled() {
        return item.disabled === "" || item.disabled;
      },
      get store() {
        return props.store;
      },
    }),
  );
}

/**
 * Renders the overflow button, registering it with the composite while focused.
 */
export function CompositeOverflowDisclosure<T extends ValidComponent = TagName>(
  props: CompositeOverflowDisclosureProps<T>,
) {
  return createInstance(
    TagName,
    useCompositeOverflowDisclosure(props as CompositeOverflowDisclosureProps),
  );
}

export interface CompositeOverflowDisclosureOptions<
  T extends ValidComponent = TagName,
>
  extends Omit<CompositeItemOptions<T>, "store">, PopoverDisclosureOptions<T> {
  store: CompositeOverflowStore;
}

export type CompositeOverflowDisclosureProps<
  T extends ValidComponent = TagName,
> = Props<T, CompositeOverflowDisclosureOptions<T>>;
