import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import { invariant } from "@ariakit/utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import type { CompositeRowOptions } from "../composite/composite-row.tsx";
import { useCompositeRow } from "../composite/composite-row.tsx";
import { useSelectListRole } from "./__list-role.ts";
import { useSelectContext } from "./select-context.tsx";
import type { SelectStore } from "./select-store.ts";

const TagName = "div";
type TagName = typeof TagName;

export function useSelectRow<T extends ValidComponent = TagName>(
  props?: SelectRowProps<T>,
): Props<T>;
export function useSelectRow(props: SelectRowProps = {}) {
  const context = useSelectContext();

  const store = () => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "SelectRow must be wrapped in a SelectList or SelectPopover component.",
    );

    return store;
  };

  const role = useSelectListRole(store);

  return useCompositeRow(
    merge(props, {
      get store() {
        return store();
      },
      get role(): SelectRowProps["role"] {
        return props.role ?? (role() === "grid" ? "row" : "presentation");
      },
    }),
  );
}

/** Groups select items for two-dimensional navigation. */
export function SelectRow<T extends ValidComponent = TagName>(
  props: SelectRowProps<T>,
) {
  return createInstance(TagName, useSelectRow(props as SelectRowProps));
}

export interface SelectRowOptions<
  T extends ValidComponent = TagName,
> extends CompositeRowOptions<T> {
  store?: SelectStore;
}

export type SelectRowProps<T extends ValidComponent = TagName> = Props<
  T,
  SelectRowOptions<T>
>;
