import { createInstance } from "@ariakit/solid-utils";
import type { HTMLProps, Options, Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { createEffect, createUniqueId, merge, useContext } from "solid-js";
import { GroupLabelContext } from "./group-label-context.tsx";

const TagName = "div";
type TagName = typeof TagName;

/**
 * Returns props to label the closest `Group` with this element.
 * @see https://ariakit.com/components/group
 */
export function useGroupLabel<T extends ValidComponent = TagName>(
  props?: GroupLabelProps<T>,
): HTMLProps<T, GroupLabelOptions<T>>;
export function useGroupLabel(props: GroupLabelProps = {}) {
  const setLabelId = useContext(GroupLabelContext);
  const defaultId = createUniqueId();
  const id = () => props.id || defaultId;

  if (setLabelId) {
    createEffect(id, (value) => {
      setLabelId(value);
      return () => setLabelId(undefined);
    });
  }

  return merge(props, {
    get "aria-hidden"() {
      return props["aria-hidden"] ?? "true";
    },
    get id() {
      return id();
    },
  });
}

/**
 * Renders a label for the closest `Group`.
 * @see https://ariakit.com/components/group
 */
export function GroupLabel(props: GroupLabelProps) {
  return createInstance(TagName, useGroupLabel(props));
}

export interface GroupLabelOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {}

export type GroupLabelProps<T extends ValidComponent = TagName> = Props<
  T,
  GroupLabelOptions<T>
>;
