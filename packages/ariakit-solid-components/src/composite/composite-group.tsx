import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { omit } from "solid-js";
import { useGroup } from "../group/group.tsx";
import type { GroupOptions } from "../group/group.tsx";
import type { CompositeStore } from "./composite-store.ts";

const TagName = "div";
type TagName = typeof TagName;

export function useCompositeGroup<T extends ValidComponent = TagName>(
  props?: CompositeGroupProps<T>,
): Props<T>;
export function useCompositeGroup(props: CompositeGroupProps = {}) {
  return useGroup<TagName>(omit(props, "store"));
}

/** Renders a group for composite items. */
export function CompositeGroup<T extends ValidComponent = TagName>(
  props: CompositeGroupProps<T>,
) {
  return createInstance(
    TagName,
    useCompositeGroup(props as CompositeGroupProps),
  );
}

export interface CompositeGroupOptions<
  T extends ValidComponent = TagName,
> extends GroupOptions<T> {
  store?: CompositeStore;
}

export type CompositeGroupProps<T extends ValidComponent = TagName> = Props<
  T,
  CompositeGroupOptions<T>
>;
