import { useStoreState } from "@ariakit/solid-store";
import type { ToPrimitive } from "@ariakit/utils";
import type { JSX } from "@solidjs/web";
import { useSelectContext } from "./select-context.tsx";
import type { SelectStore, SelectStoreValue } from "./select-store.ts";

/** Renders the current value, or the fallback for an empty selection. */
export function SelectValue<T extends SelectStoreValue = SelectStoreValue>(
  props: SelectValueProps<T> = {},
) {
  const context = useSelectContext();
  const value = useStoreState(
    () => props.store ?? context,
    ["value"],
    (state) => (state?.value.length ? state.value : props.fallback),
  );

  return (
    <>
      {props.children
        ? props.children((value() ?? "") as ToPrimitive<T>)
        : value()}
    </>
  );
}

export interface SelectValueProps<
  T extends SelectStoreValue = SelectStoreValue,
> {
  store?: SelectStore<T>;
  fallback?: T;
  children?: (value: ToPrimitive<T>) => JSX.Element;
}
