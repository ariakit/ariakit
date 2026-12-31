import { createInstance, createMergedRef } from "@ariakit/solid-utils";
import type { Options, Props, WrapInstance } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { isHydrating, merge, omit } from "solid-js";
import { FocusableContext } from "./focusable-context.tsx";

const TagName = "div";
type TagName = typeof TagName;

/**
 * Controls autofocus inside a container, including late-hydrating descendants.
 */
export function useFocusableContainer<T extends ValidComponent = TagName>(
  props?: FocusableContainerProps<T>,
): Props<T>;
export function useFocusableContainer(props: FocusableContainerProps = {}) {
  let serverElements: WeakSet<Element> | undefined;
  const ref = createMergedRef(props, (element: HTMLDivElement) => {
    if (!isHydrating()) return;
    if (props.autoFocusOnShow !== false) return;
    serverElements = new WeakSet(element.querySelectorAll("[data-autofocus]"));
  });

  const shouldAutoFocus = (node: Element) => {
    if (serverElements?.delete(node)) return false;
    return props.autoFocusOnShow !== false;
  };

  const wrapInstance: WrapInstance = (element) => (
    <FocusableContext value={shouldAutoFocus}>
      {props.wrapInstance ? props.wrapInstance(element) : element()}
    </FocusableContext>
  );

  return merge(omit(props, "autoFocusOnShow"), {
    get ref() {
      return ref();
    },
    wrapInstance,
  });
}

export function FocusableContainer(props: FocusableContainerProps) {
  return createInstance(TagName, useFocusableContainer(props));
}

export interface FocusableContainerOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {
  /** Let autofocus targets take focus as they appear. Defaults to true. */
  autoFocusOnShow?: boolean;
}
export type FocusableContainerProps<T extends ValidComponent = TagName> = Props<
  T,
  FocusableContainerOptions<T>
>;
