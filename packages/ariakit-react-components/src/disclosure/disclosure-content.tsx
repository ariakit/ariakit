import { useStoreState, useStoreStateObject } from "@ariakit/react-store";
import {
  useId,
  useMergeRefs,
  useSafeLayoutEffect,
  useWrapElement,
  createElement,
  createHook,
  forwardRef,
} from "@ariakit/react-utils";
import type { Options, Props } from "@ariakit/react-utils";
import {
  afterPaint,
  getDocument,
  hasOwnProperty,
  invariant,
  removeUndefinedValues,
  setProperty,
  supportsInert,
} from "@ariakit/utils";
import type { ElementType, RefObject } from "react";
import { useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { DialogScopedContextProvider } from "../dialog/dialog-context.tsx";
import { useDisclosureProviderContext } from "./disclosure-context.tsx";
import type { DisclosureStore } from "./disclosure-store.ts";

const TagName = "div" satisfies ElementType;
type TagName = typeof TagName;
type HTMLType = HTMLElementTagNameMap[TagName];
type TransitionState = "enter" | "leave" | null;

// The longhands that the transition shorthand sets.
const TRANSITION_LONGHANDS = [
  "transitionBehavior",
  "transitionDelay",
  "transitionDuration",
  "transitionProperty",
  "transitionTimingFunction",
] as const;

function afterTimeout(timeoutMs: number, cb: () => void) {
  const timeoutId = setTimeout(cb, timeoutMs);
  return () => clearTimeout(timeoutId);
}

// Calls `callback` at the first input that could reach `element`: a key press
// in its document, which can move focus into it, or a pointer that moves over
// it or presses it. Returns a function that stops listening. The listeners
// capture, so they run before the browser moves focus for that input, and a
// pointer move runs them before the mouse events of the same move reach
// handlers that focus on hover. A press elsewhere on the page can't reach the
// element, so it doesn't pay for the style update.
function onFirstInput(element: Element, callback: () => void) {
  const doc = getDocument(element);
  const listeners = [
    [doc, "keydown"],
    [element, "pointerdown"],
    [element, "pointerover"],
    [element, "pointermove"],
  ] as const;
  const removeListeners = () => {
    for (const [target, type] of listeners) {
      target.removeEventListener(type, listener, true);
    }
  };
  const listener = () => {
    removeListeners();
    callback();
  };
  for (const [target, type] of listeners) {
    target.addEventListener(type, listener, true);
  }
  return removeListeners;
}

function parseCSSTime(time: string | undefined) {
  const value = time?.trim() || "0s";
  const multiplier = value.endsWith("ms") ? 1 : 1000;
  const parsed = Number.parseFloat(value) * multiplier;
  // Non-numeric values such as `animation-duration: auto` parse to `NaN`; treat
  // them as 0 so they don't poison the `Math.max` that combines end times.
  return Number.isNaN(parsed) ? 0 : parsed;
}

// CSS cycles shorter delay/duration lists to match the property/name list. Pair
// each item's delay and duration; independent maxima can overestimate.
function getEndTime(names: string, delays: string, durations: string) {
  const nameList = names.split(",");
  const delayList = delays.split(",");
  const durationList = durations.split(",");
  let endTime = 0;
  for (const [index, name] of nameList.entries()) {
    // `transition-property: none` and `animation-name: none` mean nothing runs
    // for that item, so it doesn't contribute to the end time even if a delay
    // or duration is still set.
    if (name.trim() === "none") continue;
    const delay = parseCSSTime(delayList[index % delayList.length]);
    const duration = parseCSSTime(durationList[index % durationList.length]);
    endTime = Math.max(endTime, delay + duration);
  }
  return endTime;
}

// Take the longest transition or animation end time for this element.
function getElementEndTime(element: Element) {
  const {
    transitionProperty,
    transitionDuration,
    transitionDelay,
    animationName,
    animationDuration,
    animationDelay,
  } = getComputedStyle(element);
  return Math.max(
    getEndTime(transitionProperty, transitionDelay, transitionDuration),
    getEndTime(animationName, animationDelay, animationDuration),
  );
}

export function isHidden(
  mounted: boolean,
  hidden?: boolean | null,
  alwaysVisible?: boolean | null,
) {
  return !alwaysVisible && hidden !== false && (!mounted || !!hidden);
}

/**
 * Returns props to create a `DislosureContent` component.
 * @see https://ariakit.com/components/disclosure
 * @example
 * ```jsx
 * const store = useDisclosureStore();
 * const props = useDisclosureContent({ store });
 * <Disclosure store={store}>Disclosure</Disclosure>
 * <Role {...props}>Content</Role>
 * ```
 */
export const useDisclosureContent = createHook<
  TagName,
  DisclosureContentOptions
>(function useDisclosureContent({
  store,
  alwaysVisible,
  unstable_otherElementRef: otherElementRef,
  ...props
}) {
  const context = useDisclosureProviderContext();
  store = store || context;

  invariant(
    store,
    process.env.NODE_ENV !== "production" &&
      "DisclosureContent must receive a `store` prop or be wrapped in a DisclosureProvider component.",
  );

  const ref = useRef<HTMLType>(null);
  const id = useId(props.id);
  const [transition, setTransition] = useState<TransitionState>(null);
  // Content that hasn't been visible yet ignores its element and its animated
  // state, which are set right after it mounts. They only matter once it's
  // visible, so closed content doesn't render again for them.
  const shownRef = useRef(false);
  const { open, mounted, animated, contentElement } = useStoreStateObject(
    store,
    ["mounted", "animated", "contentElement"],
    {
      open: "open",
      mounted: "mounted",
      animated: (state) =>
        (state.mounted || shownRef.current) && state.animated,
      contentElement: (state) =>
        state.mounted || shownRef.current ? state.contentElement : null,
    },
  );
  const otherElement = useStoreState(
    store.disclosure,
    ["mounted", "contentElement"],
    (state) => (state?.mounted ? state.contentElement : null),
  );
  const hasClosedRef = useRef(false);

  const hidden = isHidden(mounted, props.hidden, alwaysVisible);

  useSafeLayoutEffect(() => {
    if (hidden) return;
    shownRef.current = true;
  }, [hidden]);

  // This is a workaround to avoid the content element from being reset to null
  // on fast refresh.
  useSafeLayoutEffect(() => {
    if (!ref.current) return;
    store?.setContentElement(ref.current);
  }, [store]);

  // When the disclosure content element is rendered, we automatically set the
  // animated state to true. If there's no enter animation, the animated state
  // will be set to false later on.
  useSafeLayoutEffect(() => {
    let previousAnimated: boolean | number | undefined;
    store?.setState("animated", (animated) => {
      previousAnimated = animated;
      return true;
    });
    return () => {
      if (previousAnimated === undefined) return;
      store?.setState("animated", previousAnimated);
    };
  }, [store]);

  useSafeLayoutEffect(() => {
    if (!animated) {
      // When animation detection has disabled animations (e.g., no CSS
      // transition was detected on the content element), manage data-enter so
      // wrapper elements using :has([data-enter]) work correctly even when the
      // content element itself has no transitions.
      if (!open) {
        hasClosedRef.current = true;
        setTransition(null);
      } else if (hasClosedRef.current) {
        // On reopen after animation detection disabled animations, restore
        // data-enter so enter styles are re-applied.
        hasClosedRef.current = false;
        setTransition("enter");
      }
      return;
    }
    // When the disclosure content element is rendered in a portal, we need to
    // wait for the portal to be mounted and connected to the DOM before we can
    // start the animation.
    if (!contentElement?.isConnected) {
      setTransition(null);
      return;
    }
    // Double requestAnimationFrame is necessary here to avoid potential bugs
    // when the data attribute is added before the element is fully rendered in
    // the DOM, which wouldn't trigger the animation.
    return afterPaint(() => {
      setTransition(open ? "enter" : mounted ? "leave" : null);
    });
  }, [animated, contentElement, open, mounted]);

  const leaving = transition === "leave";

  // Closing content stays on the page until its exit animation ends. Make it
  // inert until then, so that it doesn't take clicks or focus from the elements
  // under it, such as when a full-screen backdrop fades out. The content
  // element is a dependency, so an element that React renders in place of the
  // content during the exit, such as a backdrop of another type, is inert too.
  useSafeLayoutEffect(() => {
    if (!supportsInert()) return;
    if (open) return;
    if (!mounted) return;
    if (!contentElement) return;
    const makeInert = () => setProperty(contentElement, "inert", true);
    // An element without children, such as a backdrop, is cheap to make inert,
    // so the page under it takes clicks from the first frame.
    if (!contentElement.firstElementChild) return makeInert();
    // Chrome restyles the whole content when it becomes inert, which can take
    // most of the first frame of the close. The content gets the leave state
    // after that frame paints, so it becomes inert then, in the same style
    // update. This effect runs before the effect below reads the computed
    // style, which would otherwise update the style in two passes.
    if (leaving) return makeInert();
    // Until then, the content still looks open. A key press, or a pointer that
    // moves over it or presses it, makes it inert at once, so no input can move
    // focus into it, such as a menu item that takes focus on hover.
    let restore: (() => void) | undefined;
    const removeListeners = onFirstInput(contentElement, () => {
      restore = makeInert();
    });
    return () => {
      removeListeners();
      restore?.();
    };
  }, [open, mounted, contentElement, leaving]);

  useSafeLayoutEffect(() => {
    if (!store) return;
    if (!animated) return;
    if (!transition) return;
    if (!contentElement) return;
    const stopAnimation = () => store?.setState("animating", false);
    const stopAnimationSync = () => flushSync(stopAnimation);
    // Ignore transition states that don't match the current open state. This
    // may happen because transitions are updated asynchronously using
    // requestAnimationFrame.
    if (transition === "leave" && open) return;
    if (transition === "enter" && !open) return;
    // When the animated state is a number, the user has manually set the
    // animation timeout, so we just respect it.
    if (typeof animated === "number") {
      const timeout = animated;
      return afterTimeout(timeout, stopAnimationSync);
    }
    // Derive a timeout because transition and animation end events may never
    // fire. Use the longest timeline when multiple transitions or animations
    // run.
    const elements = [contentElement];
    // If we're rendering a dialog backdrop, otherElement will be the dialog
    // element itself. We need to consider both the backdrop and the dialog
    // animation/transition durations and delays because the dialog may be
    // animated while the backdrop is not.
    if (otherElement) {
      elements.push(otherElement);
    }
    // Conversely, if we're rendering a dialog, its backdrop may be animated
    // while the dialog itself is not. The backdrop element isn't tracked in the
    // store, so the dialog passes it in through otherElementRef.
    const relatedElement = otherElementRef?.current;
    if (relatedElement) {
      elements.push(relatedElement);
    }
    // The timeout is the longest end time among the content element and the
    // related elements, so none of them gets hidden before its own transition
    // or animation ends.
    const timeout = Math.max(...elements.map(getElementEndTime));
    // If the timeout is zero, there's no animation or transition, either
    // because they weren't defined in the CSS or the duration was explicitly
    // set to zero. In this scenario, we can halt the animation right away and,
    // if we're entering, we can set the animated state to false so the element
    // unmounts immediately on close without waiting for a leave animation.
    if (!timeout) {
      if (transition === "enter") {
        store.setState("animated", false);
      }
      stopAnimation();
      return;
    }
    // Since setTimeout may be delayed by a few milliseconds, we need to
    // subtract a frame duration from the timeout to make sure the animation is
    // stopped right after it ends, preventing flickering.
    const frameRate = 1000 / 60;
    const maxTimeout = Math.max(timeout - frameRate, 0);
    return afterTimeout(maxTimeout, stopAnimationSync);
  }, [
    store,
    animated,
    contentElement,
    otherElement,
    otherElementRef,
    open,
    transition,
  ]);

  props = useWrapElement(
    props,
    (element) => (
      <DialogScopedContextProvider value={store}>
        {element}
      </DialogScopedContextProvider>
    ),
    [store],
  );

  const styleProp = props.style;
  const style = useMemo(() => {
    if (!hidden) {
      return styleProp;
    }
    const hiddenStyle = { ...styleProp, display: "none" };
    if (!animated) {
      return hiddenStyle;
    }
    // Animated content is hidden only after its exit transitions end, display
    // included. A discrete display transition that starts now would keep it on
    // the page for another duration, and Chrome makes an element inert while it
    // transitions to display: none, which restyles every element in it.
    if (!styleProp || !hasOwnProperty(styleProp, "transition")) {
      return { ...hiddenStyle, transitionBehavior: "normal" };
    }
    // React updates a shorthand and its longhands key by key, so it can't
    // restore a longhand that a changed shorthand resets. A style prop that
    // mixes them keeps its own transition values while hidden.
    if (TRANSITION_LONGHANDS.some((key) => hasOwnProperty(styleProp, key))) {
      return hiddenStyle;
    }
    // React compares keys, so a longhand next to a transition key, even an
    // undefined one, would conflict. The key itself is replaced instead.
    return { ...hiddenStyle, transition: "none" };
  }, [hidden, animated, styleProp]);

  props = {
    "data-open": open || undefined,
    "data-enter": transition === "enter" || undefined,
    "data-leave": transition === "leave" || undefined,
    hidden,
    ...props,
    id,
    ref: useMergeRefs(id ? store.setContentElement : null, ref, props.ref),
    style,
  };

  // useDialog computes focusable defaults after this hook. Remove sentinels
  // before they can overwrite those later defaults.
  return removeUndefinedValues(props);
});

const DisclosureContentImpl = forwardRef(function DisclosureContentImpl(
  props: DisclosureContentProps,
) {
  const htmlProps = useDisclosureContent(props);
  return createElement(TagName, htmlProps);
});

/**
 * Renders an element that can be shown or hidden by a
 * [`Disclosure`](https://ariakit.com/components/disclosure) component.
 * @see https://ariakit.com/components/disclosure
 * @example
 * ```jsx {3}
 * <DisclosureProvider>
 *   <Disclosure>Disclosure</Disclosure>
 *   <DisclosureContent>Content</DisclosureContent>
 * </DisclosureProvider>
 * ```
 */
export const DisclosureContent = forwardRef(function DisclosureContent({
  unmountOnHide,
  ...props
}: DisclosureContentProps) {
  const context = useDisclosureProviderContext();
  const store = props.store || context;
  const mounted = useStoreState(
    store,
    ["mounted"],
    (state) => !unmountOnHide || state?.mounted,
  );
  if (mounted === false) return null;
  return <DisclosureContentImpl {...props} />;
});

export interface DisclosureContentOptions<
  _T extends ElementType = TagName,
> extends Options {
  /**
   * Object returned by the
   * [`useDisclosureStore`](https://ariakit.com/reference/use-disclosure-store)
   * hook. If not provided, the closest
   * [`DisclosureProvider`](https://ariakit.com/reference/disclosure-provider)
   * component's context will be used.
   */
  store?: DisclosureStore;
  /**
   * A ref to another element whose CSS transitions and animations should be
   * taken into account when computing the animation timeout, such as the
   * dialog's backdrop element, which may be animated while the dialog itself is
   * not.
   * @deprecated
   * @private
   */
  unstable_otherElementRef?: RefObject<HTMLElement | null>;
  /**
   * Determines whether the content element should remain visible even when the
   * [`open`](https://ariakit.com/reference/disclosure-provider#open) state is
   * `false`. If this prop is set to `true`, the `hidden` prop and the `display:
   * none` style will not be applied, unless explicitly set otherwise.
   *
   * This prop is particularly useful when using third-party animation libraries
   * such as Motion or React Spring, where the element needs to be visible for
   * exit animations to work.
   *
   * Live examples:
   * - [Dialog with
   *   Motion](https://ariakit.com/examples/dialog-framer-motion)
   * - [Menu with
   *   Motion](https://ariakit.com/examples/menu-framer-motion)
   * - [Tooltip with
   *   Motion](https://ariakit.com/examples/tooltip-framer-motion)
   * - [Dialog with details &
   *   summary](https://ariakit.com/examples/dialog-details)
   * @default false
   */
  alwaysVisible?: boolean;
  /**
   * When set to `true`, the content element will be unmounted and removed from
   * the DOM when it's hidden.
   *
   * Live examples:
   * - [Navigation Menubar](https://ariakit.com/examples/menubar-navigation)
   * - [Combobox with integrated
   *   filter](https://ariakit.com/examples/combobox-filtering-integrated)
   * - [Textarea with inline
   *   Combobox](https://ariakit.com/examples/combobox-textarea)
   * - [Standalone Popover](https://ariakit.com/examples/popover-standalone)
   * - [Animated Select](https://ariakit.com/examples/select-animated)
   * - [Multi-Select](https://ariakit.com/examples/select-multiple)
   * @default false
   */
  unmountOnHide?: boolean;
}

export type DisclosureContentProps<T extends ElementType = TagName> = Props<
  T,
  DisclosureContentOptions<T>
>;
