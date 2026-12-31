import { useStoreState } from "@ariakit/solid-store";
import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import { getPopupRole } from "@ariakit/utils";
import type { ValidComponent } from "@solidjs/web";
import { merge, useContext } from "solid-js";
import { useCompositeGroup } from "../composite/composite-group.tsx";
import type { CompositeGroupOptions } from "../composite/composite-group.tsx";
import {
  useComboboxScopedContext,
  useComboboxStoreSource,
  ComboboxListRoleContext,
} from "./combobox-context.tsx";
import type { ComboboxStore } from "./combobox-store.ts";
const TagName = "div";
type TagName = typeof TagName;

export function useComboboxGroup<T extends ValidComponent = TagName>(
  props?: ComboboxGroupProps<T>,
): Props<T>;
export function useComboboxGroup(props: ComboboxGroupProps = {}) {
  const context = useComboboxScopedContext();
  const store = useComboboxStoreSource(props, "ComboboxGroup", context);
  const role = useContext(ComboboxListRoleContext);
  const content = useStoreState(store, "contentElement");

  return useCompositeGroup<TagName>(
    merge(props, {
      get store() {
        return store();
      },
      get role() {
        const popupRole =
          role?.store === store() ? role.role : getPopupRole(content());
        return props.role ?? (popupRole === "grid" ? "rowgroup" : "group");
      },
    }),
  );
}

/** Groups related options, or rows in a grid. */
export function ComboboxGroup<T extends ValidComponent = TagName>(
  props: ComboboxGroupProps<T>,
) {
  return createInstance(TagName, useComboboxGroup(props as ComboboxGroupProps));
}

export interface ComboboxGroupOptions<
  T extends ValidComponent = TagName,
> extends CompositeGroupOptions<T> {
  store?: ComboboxStore;
}
export type ComboboxGroupProps<T extends ValidComponent = TagName> = Props<
  T,
  ComboboxGroupOptions<T>
>;
