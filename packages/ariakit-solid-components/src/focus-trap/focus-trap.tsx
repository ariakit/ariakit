import { createInstance } from "@ariakit/solid-utils";
import type { HTMLProps, Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import type { VisuallyHiddenOptions } from "../visually-hidden/visually-hidden.tsx";
import { useVisuallyHidden } from "../visually-hidden/visually-hidden.tsx";

const TagName = "span";
type TagName = typeof TagName;

/** Returns props for a visually hidden tab stop. */
export function useFocusTrap<T extends ValidComponent = TagName>(
  props?: FocusTrapProps<T>,
): HTMLProps<T, FocusTrapOptions<T>>;
export function useFocusTrap(props: FocusTrapProps = {}) {
  return useVisuallyHidden(
    merge(props, {
      get "data-focus-trap"() {
        return props["data-focus-trap"] ?? "";
      },
      get tabindex() {
        return props.tabindex ?? 0;
      },
      get "aria-hidden"() {
        return props["aria-hidden"] ?? "true";
      },
      get style(): FocusTrapProps["style"] {
        // Prevent unintended scroll jumps.
        const style = props.style;
        if (typeof style === "string") {
          return `position:fixed;top:0;left:0;${style}`;
        }

        return {
          position: "fixed" as const,
          top: "0px",
          left: "0px",
          ...style,
        };
      },
    }),
  );
}

/** Renders a focus trap element. */
export function FocusTrap(props: FocusTrapProps) {
  return createInstance(TagName, useFocusTrap(props));
}

export type FocusTrapOptions<T extends ValidComponent = TagName> =
  VisuallyHiddenOptions<T>;

export type FocusTrapProps<T extends ValidComponent = TagName> = Props<
  T,
  FocusTrapOptions<T>
>;
