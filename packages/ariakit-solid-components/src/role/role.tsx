import { elements } from "@ariakit/components/role/role";
import { createInstance } from "@ariakit/solid-utils";
import type { Options, Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import type { Component } from "solid-js";

export type RoleOptions<T extends ValidComponent = "div"> = Options<T>;
export type RoleProps<T extends ValidComponent = "div"> = Props<T>;

type RoleElements = {
  [K in (typeof elements)[number]]: Component<RoleProps<K>>;
};

export function useRole<T extends ValidComponent = "div">(
  props?: RoleProps<T>,
): RoleProps<T>;
export function useRole(props: RoleProps = {}) {
  return props;
}

function createRole<T extends ValidComponent>(tag: T) {
  const Role = (props: RoleProps<T>) => {
    return createInstance(tag, props);
  };

  return Role;
}

/**
 * Renders a div by default. Use a tag helper for native attributes and refs.
 */
export const Role = Object.assign(
  createRole("div"),
  Object.fromEntries(
    elements.map((tag) => [tag, createRole(tag)]),
  ) as RoleElements,
);
