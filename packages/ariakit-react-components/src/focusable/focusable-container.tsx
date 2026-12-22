import {
  useEvent,
  useMergeRefs,
  useWrapElement,
  createElement,
  createHook,
  forwardRef,
} from "@ariakit/react-utils";
import type { Options, Props } from "@ariakit/react-utils";
import { afterPaint } from "@ariakit/utils";
import type { ElementType } from "react";
import { useRef } from "react";
import { useHydrationEffect } from "./__use-hydration-effect.ts";
import { FocusableContext } from "./focusable-context.tsx";

const TagName = "div" satisfies ElementType;
type TagName = typeof TagName;
type HTMLType = HTMLElementTagNameMap[TagName];

/**
 * Returns props to create a `FocusableContainer` component.
 * @see https://ariakit.com/components/focusable
 * @example
 * ```jsx
 * const props = useFocusableContainer();
 * <Role {...props} />
 * ```
 */
export const useFocusableContainer = createHook<
  TagName,
  FocusableContainerOptions
>(function useFocusableContainer({ autoFocusOnShow = true, ...props }) {
  const ref = useRef<HTMLType>(null);
  const serverElementsRef = useRef<WeakSet<Element> | null>(null);

  // React can hydrate the content of a Suspense boundary after a dialog moves
  // focus to its initial element and turns this value on. The content was there
  // when the dialog opened, so it must not take the focus.
  useHydrationEffect(() => {
    if (autoFocusOnShow) return;
    if (!ref.current) return;
    const elements = ref.current.querySelectorAll("[data-autofocus]");
    serverElementsRef.current = new WeakSet(Array.from(elements));
  });

  // Dialogs change this value after they open. Pass a stable function so that
  // the change doesn't render every focusable element inside the container.
  const shouldAutoFocusOnShow = useEvent((element: Element) => {
    // The element hydrates only once. React attaches its ref again later, for
    // example when Activity shows it, and the element can take the focus then.
    // Strict Mode attaches the ref twice, so wait until that is done. An
    // element that hydrates with the container calls this before the set
    // exists, so don't check the set first.
    afterPaint(() => serverElementsRef.current?.delete(element));
    if (serverElementsRef.current?.has(element)) return false;
    return autoFocusOnShow;
  });

  props = useWrapElement(
    props,
    (element) => (
      <FocusableContext.Provider value={shouldAutoFocusOnShow}>
        {element}
      </FocusableContext.Provider>
    ),
    [shouldAutoFocusOnShow],
  );

  return { ...props, ref: useMergeRefs(ref, props.ref) };
});

/**
 * Renders a div that wraps
 * [`Focusable`](https://ariakit.com/reference/focusable) components and
 * controls whether they can be auto-focused.
 * @see https://ariakit.com/components/focusable
 * @example
 * ```jsx
 * <FocusableContainer autoFocusOnShow={false}>
 *   <Focusable autoFocus />
 * </FocusableContainer>
 * ```
 */
export const FocusableContainer = forwardRef(function FocusableContainer(
  props: FocusableContainerProps,
) {
  const htmlProps = useFocusableContainer(props);
  return createElement(TagName, htmlProps);
});

export interface FocusableContainerOptions<
  _T extends ElementType = TagName,
> extends Options {
  /**
   * Determines whether [`Focusable`](https://ariakit.com/reference/focusable)
   * elements inside the container should be automatically focused when the
   * container is shown and they have the
   * [`autoFocus`](https://ariakit.com/reference/focusable#autofocus) prop.
   * @default true
   */
  autoFocusOnShow?: boolean;
}

export type FocusableContainerProps<T extends ElementType = TagName> = Props<
  T,
  FocusableContainerOptions<T>
>;
