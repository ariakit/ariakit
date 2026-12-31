import { callEvent, createInstance } from "@ariakit/solid-utils";
import type { Options, Props } from "@ariakit/solid-utils";
import { invariant } from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { createUniqueId, merge, omit } from "solid-js";
import { useSelectRef } from "./__utils.ts";
import { useSelectProviderContext } from "./select-context.tsx";
import type { SelectStore } from "./select-store.ts";

const TagName = "div";
type TagName = typeof TagName;

export function useSelectLabel<T extends ValidComponent = TagName>(
  props?: SelectLabelProps<T>,
): Props<T>;
export function useSelectLabel(props: SelectLabelProps = {}) {
  const context = useSelectProviderContext();

  const store = () => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "SelectLabel must receive a `store` prop or be wrapped in a SelectProvider component.",
    );

    return store;
  };

  const fallback = createUniqueId();
  const ref = useSelectRef(props, store, "labelElement");

  const onClick: JSX.EventHandler<HTMLDivElement, MouseEvent> = (event) => {
    callEvent(props.onClick, event);
    if (event.defaultPrevented) return;
    // Allow the current click to finish before moving focus.
    queueMicrotask(() => store().getState().selectElement?.focus());
  };

  return merge(omit(props, "store"), ref, {
    get id() {
      return props.id || fallback;
    },
    get style(): SelectLabelProps["style"] {
      const style = props.style;
      if (typeof style === "string") {
        return `cursor:default;${style}`;
      }
      return { cursor: "default", ...style };
    },
    onClick,
  });
}

/** Labels and focuses the select trigger. */
export function SelectLabel<T extends ValidComponent = TagName>(
  props: SelectLabelProps<T>,
) {
  return createInstance(TagName, useSelectLabel(props as SelectLabelProps));
}

export interface SelectLabelOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {
  store?: SelectStore;
}

export type SelectLabelProps<T extends ValidComponent = TagName> = Props<
  T,
  SelectLabelOptions<T>
>;
