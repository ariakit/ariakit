import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { omit } from "solid-js";
import { useGroupLabel } from "../group/group-label.tsx";
import type { GroupLabelOptions } from "../group/group-label.tsx";
import type { CompositeStore } from "./composite-store.ts";

const TagName = "div";
type TagName = typeof TagName;

export function useCompositeGroupLabel<T extends ValidComponent = TagName>(
  props?: CompositeGroupLabelProps<T>,
): Props<T>;
export function useCompositeGroupLabel(props: CompositeGroupLabelProps = {}) {
  return useGroupLabel<TagName>(omit(props, "store"));
}

/** Renders a label for a group of composite items. */
export function CompositeGroupLabel<T extends ValidComponent = TagName>(
  props: CompositeGroupLabelProps<T>,
) {
  return createInstance(
    TagName,
    useCompositeGroupLabel(props as CompositeGroupLabelProps),
  );
}

export interface CompositeGroupLabelOptions<
  T extends ValidComponent = TagName,
> extends GroupLabelOptions<T> {
  store?: CompositeStore;
}

export type CompositeGroupLabelProps<T extends ValidComponent = TagName> =
  Props<T, CompositeGroupLabelOptions<T>>;
