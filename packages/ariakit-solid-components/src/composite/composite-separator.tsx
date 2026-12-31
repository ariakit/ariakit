import { useStoreState } from "@ariakit/solid-store";
import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import { invariant } from "@ariakit/utils";
import type { ValidComponent } from "@solidjs/web";
import { merge, omit } from "solid-js";
import { useSeparator } from "../separator/separator.tsx";
import type { SeparatorOptions } from "../separator/separator.tsx";
import { useCompositeScopedContext } from "./composite-context.tsx";
import type { CompositeStore } from "./composite-store.ts";

const TagName = "hr";
type TagName = typeof TagName;

export function useCompositeSeparator<T extends ValidComponent = TagName>(
  props?: CompositeSeparatorProps<T>,
): Props<T>;
export function useCompositeSeparator(props: CompositeSeparatorProps = {}) {
  const context = useCompositeScopedContext();
  const orientation = useStoreState(() => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "CompositeSeparator must be wrapped in a Composite component.",
    );

    return store;
  }, "orientation");

  return useSeparator<TagName>(
    merge(omit(props, "store"), {
      get orientation() {
        return (
          props.orientation ??
          (orientation() === "horizontal" ? "vertical" : "horizontal")
        );
      },
    }),
  );
}

/** Renders a divider perpendicular to the composite's orientation. */
export function CompositeSeparator<T extends ValidComponent = TagName>(
  props: CompositeSeparatorProps<T>,
) {
  return createInstance(
    TagName,
    useCompositeSeparator(props as CompositeSeparatorProps),
  );
}

export interface CompositeSeparatorOptions<
  T extends ValidComponent = TagName,
> extends SeparatorOptions<T> {
  store?: CompositeStore;
}

export type CompositeSeparatorProps<T extends ValidComponent = TagName> = Props<
  T,
  CompositeSeparatorOptions<T>
>;
