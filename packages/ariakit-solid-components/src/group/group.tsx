import { createInstance } from "@ariakit/solid-utils";
import type {
  HTMLProps,
  Options,
  Props,
  WrapInstance,
} from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { createSignal, merge } from "solid-js";
import { GroupLabelContext } from "./group-label-context.tsx";

const TagName = "div";
type TagName = typeof TagName;

/**
 * Returns props to create a `Group` component.
 * @see https://ariakit.com/components/group
 */
export function useGroup<T extends ValidComponent = TagName>(
  props?: GroupProps<T>,
): HTMLProps<T, GroupOptions<T>>;
export function useGroup(props: GroupProps = {}) {
  const [labelId, setLabelId] = createSignal<string>();

  const wrapInstance: WrapInstance = (element) => (
    <GroupLabelContext value={setLabelId}>
      {props.wrapInstance ? props.wrapInstance(element) : element()}
    </GroupLabelContext>
  );

  return merge(props, {
    get role() {
      return props.role ?? "group";
    },
    get "aria-labelledby"() {
      const label = props["aria-label"];

      return (
        props["aria-labelledby"] ??
        (typeof label === "string" ? undefined : labelId())
      );
    },
    wrapInstance,
  });
}

/**
 * Renders a group, optionally labelled by a nested `GroupLabel`.
 * @see https://ariakit.com/components/group
 * @example
 * ```jsx
 * <Group>
 *   <GroupLabel>Formatting</GroupLabel>
 * </Group>
 * ```
 */
export function Group(props: GroupProps) {
  return createInstance(TagName, useGroup(props));
}

export interface GroupOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {}

export type GroupProps<T extends ValidComponent = TagName> = Props<
  T,
  GroupOptions<T>
>;
