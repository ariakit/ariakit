import { createInstance, createMergedRef } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import { isButton } from "@ariakit/utils";
import type { ValidComponent } from "@solidjs/web";
import { createSignal, merge } from "solid-js";
import type { CommandOptions } from "../command/command.tsx";
import { useCommand } from "../command/command.tsx";

const TagName = "button";
type TagName = typeof TagName;

export interface ButtonOptions<
  T extends ValidComponent = TagName,
> extends CommandOptions<T> {}

export type ButtonProps<T extends ValidComponent = TagName> = Props<
  T,
  ButtonOptions<T>
>;

/** Returns props for an accessible button, including on non-native elements. */
export function useButton<T extends ValidComponent = TagName>(
  props?: ButtonProps<T>,
): Props<T>;
export function useButton(props: ButtonProps = {}) {
  const [element, setElement] = createSignal<HTMLButtonElement>();
  const ref = createMergedRef(props, setElement);

  return useCommand(
    merge(props, {
      get ref() {
        return ref();
      },
      get role() {
        if (props.role != null) {
          return props.role;
        }

        const node = element();
        if (!node) return undefined;
        if (isButton(node)) return undefined;
        if (node.localName === "a") return undefined;
        return "button" as const;
      },
    }),
  );
}

/** Renders a button with keyboard activation and visible focus. */
export function Button<T extends ValidComponent = TagName>(
  props: ButtonProps<T>,
) {
  return createInstance(TagName, useButton(props as ButtonProps));
}
