import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge, omit, useContext } from "solid-js";
import { useCheckboxCheck } from "../checkbox/checkbox-check.tsx";
import type { CheckboxCheckOptions } from "../checkbox/checkbox-check.tsx";
import { ComboboxItemCheckedContext } from "./combobox-context.tsx";
import type { ComboboxStore } from "./combobox-store.ts";
const TagName = "span";
type TagName = typeof TagName;

export function useComboboxItemCheck<T extends ValidComponent = TagName>(
  props?: ComboboxItemCheckProps<T>,
): Props<T>;
export function useComboboxItemCheck(props: ComboboxItemCheckProps = {}) {
  const checked = useContext(ComboboxItemCheckedContext);

  return useCheckboxCheck<TagName>(
    merge(omit(props, "store"), {
      get checked() {
        return props.checked ?? checked();
      },
    }),
  );
}

/** Displays a checkmark when the enclosing option is selected. */
export function ComboboxItemCheck<T extends ValidComponent = TagName>(
  props: ComboboxItemCheckProps<T>,
) {
  return createInstance(
    TagName,
    useComboboxItemCheck(props as ComboboxItemCheckProps),
  );
}

export interface ComboboxItemCheckOptions<
  T extends ValidComponent = TagName,
> extends Omit<CheckboxCheckOptions<T>, "store"> {
  store?: ComboboxStore;
}
export type ComboboxItemCheckProps<T extends ValidComponent = TagName> = Props<
  T,
  ComboboxItemCheckOptions<T>
>;
