import { useStoreState } from "@ariakit/solid-store";
import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import { getPopupRole } from "@ariakit/utils";
import type { ValidComponent } from "@solidjs/web";
import { merge, useContext } from "solid-js";
import { useCompositeRow } from "../composite/composite-row.tsx";
import type { CompositeRowOptions } from "../composite/composite-row.tsx";
import {
  useComboboxScopedContext,
  useComboboxStoreSource,
  ComboboxListRoleContext,
} from "./combobox-context.tsx";
import type { ComboboxStore } from "./combobox-store.ts";
const TagName = "div";
type TagName = typeof TagName;

export function useComboboxRow<T extends ValidComponent = TagName>(
  props?: ComboboxRowProps<T>,
): Props<T>;
export function useComboboxRow(props: ComboboxRowProps = {}) {
  const context = useComboboxScopedContext();
  const store = useComboboxStoreSource(props, "ComboboxRow", context);
  const role = useContext(ComboboxListRoleContext);
  const content = useStoreState(store, "contentElement");

  return useCompositeRow<TagName>(
    merge(props, {
      get store() {
        return store();
      },
      get role() {
        const popupRole =
          role?.store === store() ? role.role : getPopupRole(content());
        return props.role ?? (popupRole === "grid" ? "row" : "presentation");
      },
    }),
  );
}

/** Groups combobox items into a row for grid navigation. */
export function ComboboxRow<T extends ValidComponent = TagName>(
  props: ComboboxRowProps<T>,
) {
  return createInstance(TagName, useComboboxRow(props as ComboboxRowProps));
}

export interface ComboboxRowOptions<
  T extends ValidComponent = TagName,
> extends CompositeRowOptions<T> {
  store?: ComboboxStore;
}
export type ComboboxRowProps<T extends ValidComponent = TagName> = Props<
  T,
  ComboboxRowOptions<T>
>;
