import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import { usePopoverAnchor } from "../popover/popover-anchor.tsx";
import type { PopoverAnchorOptions } from "../popover/popover-anchor.tsx";
import { useComboboxProviderContext } from "./combobox-context.tsx";
import type { ComboboxStore } from "./combobox-store.ts";
const TagName = "div";
type TagName = typeof TagName;

export function useComboboxAnchor<T extends ValidComponent = TagName>(
  props?: ComboboxAnchorProps<T>,
): Props<T>;
export function useComboboxAnchor(props: ComboboxAnchorProps = {}) {
  const context = useComboboxProviderContext();

  return usePopoverAnchor<TagName>(
    merge(props, {
      get store() {
        return props.store ?? context;
      },
    }),
  );
}

/** Anchors the popup to a custom element. */
export function ComboboxAnchor<T extends ValidComponent = TagName>(
  props: ComboboxAnchorProps<T>,
) {
  return createInstance(
    TagName,
    useComboboxAnchor(props as ComboboxAnchorProps),
  );
}

export interface ComboboxAnchorOptions<
  T extends ValidComponent = TagName,
> extends PopoverAnchorOptions<T> {
  store?: ComboboxStore;
}
export type ComboboxAnchorProps<T extends ValidComponent = TagName> = Props<
  T,
  ComboboxAnchorOptions<T>
>;
