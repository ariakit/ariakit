import { useStoreState } from "@ariakit/solid-store";
import { createInstance, callEvent } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { merge, createRenderEffect } from "solid-js";
import { usePopoverDisclosure } from "../popover/popover-disclosure.tsx";
import type { PopoverDisclosureOptions } from "../popover/popover-disclosure.tsx";
import {
  useComboboxProviderContext,
  useComboboxStoreSource,
} from "./combobox-context.tsx";
import type { ComboboxStore } from "./combobox-store.ts";
const TagName = "button";
type TagName = typeof TagName;
function Icon() {
  return (
    <svg
      aria-hidden="true"
      display="block"
      fill="none"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-linejoin="round"
      stroke-width={1.5}
      viewBox="0 0 16 16"
      height="1em"
      width="1em"
      pointer-events="none"
    >
      <polyline points="4,6 8,10 12,6" />
    </svg>
  );
}

export function useComboboxDisclosure<T extends ValidComponent = TagName>(
  props?: ComboboxDisclosureProps<T>,
): Props<T>;
export function useComboboxDisclosure(props: ComboboxDisclosureProps = {}) {
  const store = useComboboxStoreSource(
    props,
    "ComboboxDisclosure",
    useComboboxProviderContext(),
  );

  const composite = useStoreState(store, "compositeElement");

  const onClick: JSX.EventHandler<HTMLButtonElement, MouseEvent> = (event) => {
    callEvent(props.onClick, event);
    if (event.defaultPrevented) return;
    store().setDisclosureElement(store().getState().compositeElement);
  };

  const open = useStoreState(store, "open");
  const disclosure = useStoreState(store, "disclosureElement");

  createRenderEffect(
    () => ({ current: store(), node: composite(), trigger: disclosure() }),
    ({ current, node, trigger }) => {
      if (node || !trigger?.isConnected) {
        current.setDisclosureElement(node);
      }
    },
  );

  const onMouseDown: JSX.EventHandler<HTMLButtonElement, MouseEvent> = (
    event,
  ) => {
    callEvent(props.onMouseDown, event);
    if (event.defaultPrevented) return;
    event.preventDefault();
    store().move(null);
  };

  return usePopoverDisclosure(
    merge(props, {
      get store() {
        return store();
      },
      get tabindex() {
        return props.tabindex ?? -1;
      },
      get "aria-label"() {
        return props["aria-label"] ?? (open() ? "Hide popup" : "Show popup");
      },
      get "aria-expanded"() {
        return (
          props["aria-expanded"] ??
          (open() ? ("true" as const) : ("false" as const))
        );
      },
      onMouseDown,
      get children() {
        return props.children ?? <Icon />;
      },
      onClick,
    }),
  );
}

/** Toggles the popup while retaining focus on the input. */
export function ComboboxDisclosure<T extends ValidComponent = TagName>(
  props: ComboboxDisclosureProps<T>,
) {
  return createInstance(
    TagName,
    useComboboxDisclosure(props as ComboboxDisclosureProps),
  );
}

export interface ComboboxDisclosureOptions<
  T extends ValidComponent = TagName,
> extends PopoverDisclosureOptions<T> {
  store?: ComboboxStore;
}
export type ComboboxDisclosureProps<T extends ValidComponent = TagName> = Props<
  T,
  ComboboxDisclosureOptions<T>
>;
