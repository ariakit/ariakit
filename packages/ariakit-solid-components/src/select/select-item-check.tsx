import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge, omit, useContext } from "solid-js";
import type { CheckboxCheckOptions } from "../checkbox/checkbox-check.tsx";
import { useCheckboxCheck } from "../checkbox/checkbox-check.tsx";
import { SelectItemCheckedContext } from "./select-context.tsx";
import type { SelectStore } from "./select-store.ts";

const TagName = "span";
type TagName = typeof TagName;

export function useSelectItemCheck<T extends ValidComponent = TagName>(
  props?: SelectItemCheckProps<T>,
): Props<T>;
export function useSelectItemCheck(props: SelectItemCheckProps = {}) {
  const checked = useContext(SelectItemCheckedContext);

  return useCheckboxCheck(
    merge(omit(props, "store"), {
      get checked() {
        return props.checked ?? checked();
      },
    }),
  );
}

/** Displays a checkmark when the enclosing select item is selected. */
export function SelectItemCheck<T extends ValidComponent = TagName>(
  props: SelectItemCheckProps<T>,
) {
  return createInstance(
    TagName,
    useSelectItemCheck(props as SelectItemCheckProps),
  );
}

export interface SelectItemCheckOptions<
  T extends ValidComponent = TagName,
> extends Omit<CheckboxCheckOptions<T>, "store"> {
  store?: SelectStore;
}

export type SelectItemCheckProps<T extends ValidComponent = TagName> = Props<
  T,
  SelectItemCheckOptions<T>
>;
