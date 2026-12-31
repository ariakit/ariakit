import { useStoreState } from "@ariakit/solid-store";
import { createInstance, createMergedRef } from "@ariakit/solid-utils";
import type { Options, Props, WrapInstance } from "@ariakit/solid-utils";
import {
  afterPaint,
  getDocument,
  hasOwnProperty,
  setProperty,
  supportsInert,
} from "@ariakit/utils";
import { isServer } from "@solidjs/web";
import type { ValidComponent } from "@solidjs/web";
import {
  createEffect,
  createRenderEffect,
  createSignal,
  createUniqueId,
  merge,
  omit,
  onCleanup,
  Show,
} from "solid-js";
import {
  disclosureContentIds,
  DisclosureScopedContextProvider,
  useDisclosureStoreSource,
} from "./disclosure-context.tsx";
import type { DisclosureStore } from "./disclosure-store.ts";

const TagName = "div";
type TagName = typeof TagName;
type TransitionState = "enter" | "leave" | null;

const TRANSITION_LONGHANDS = [
  "transition-behavior",
  "transition-delay",
  "transition-duration",
  "transition-property",
  "transition-timing-function",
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
  hidden?: DisclosureContentProps["hidden"] | null,
  alwaysVisible?: boolean | null,
) {
  return !alwaysVisible && hidden !== false && (!mounted || hidden != null);
}

/** Returns live props for content controlled by a Disclosure. */
export function useDisclosureContent<T extends ValidComponent = TagName>(
  props?: DisclosureContentProps<T>,
): Props<T>;
export function useDisclosureContent(props: DisclosureContentProps = {}) {
  const store = useDisclosureStoreSource(props, "DisclosureContent");
  const [element, setElement] = createSignal<HTMLDivElement | undefined>(
    undefined,
    { ownedWrite: true },
  );
  const ref = createMergedRef(props, setElement);
  const [transition, setTransition] = createSignal<TransitionState>(null);
  const defaultId = createUniqueId();
  const id = () => props.id ?? defaultId;
  const open = useStoreState(store, "open");
  const mounted = useStoreState(store, "mounted");
  const animated = useStoreState(store, "animated");

  const otherElement = useStoreState(
    () => store().disclosure,
    ["mounted", "contentElement"],
    (state) => (state?.mounted ? state.contentElement : null),
  );

  const hidden = () => isHidden(mounted(), props.hidden, props.alwaysVisible);

  createRenderEffect(
    () => ({ store: store(), node: element() }),
    ({ store, node }) => {
      if (!node) return;
      disclosureContentIds.set(node, id);
      store.setContentElement(node);

      return () => {
        disclosureContentIds.delete(node);
        if (store.getState().contentElement === node) {
          store.setContentElement(null);
        }
      };
    },
  );

  // Detect animations on first enter. An explicit numeric timeout takes
  // precedence over CSS, even for content mounted only while open.
  createRenderEffect(store, (store) => {
    const previous = store.getState().animated;
    if (typeof previous !== "number") {
      store.setState("animated", true);
    }
    return () => store.setState("animated", previous);
  });

  createEffect(
    () => ({
      node: element(),
      open: open(),
      mounted: mounted(),
      animated: animated(),
    }),
    ({ node, open, mounted, animated }) => {
      if (!animated || !mounted) {
        // Wrappers can use :has([data-enter]) even without a transition.
        setTransition(open ? "enter" : null);
        return;
      }
      if (!node?.isConnected) return;

      // Let the initial styles paint before triggering the transition.
      return afterPaint(() => setTransition(open ? "enter" : "leave"));
    },
  );

  // Defer the inert subtree style update to the leave frame, unless an input
  // could move focus into the closing content before then.
  createRenderEffect(
    () => ({
      node: !open() && mounted() ? element() : undefined,
      leaving: transition() === "leave",
    }),
    ({ node, leaving }) => {
      if (!node) return;
      if (!supportsInert()) return;

      const makeInert = () => setProperty(node, "inert", true);
      if (leaving || !node.firstElementChild) {
        return makeInert();
      }

      let restore: (() => void) | undefined;
      const removeListeners = onFirstInput(node, () => {
        restore = makeInert();
      });

      return () => {
        removeListeners();
        restore?.();
      };
    },
  );

  // Read computed styles after the data attributes have reached the DOM. A new
  // direction cancels the old timer even before the next paint.
  createEffect(
    () => ({
      store: store(),
      node: element(),
      other: otherElement(),
      related: props.unstable_otherElement,
      open: open(),
      animated: animated(),
      phase: transition(),
    }),
    ({ store, node, other, related, open, animated, phase }) => {
      if (!node) return;
      if (!animated) return;
      if (!phase) return;
      if ((phase === "enter") !== open) return;

      const stop = () => store.setState("animating", false);
      if (typeof animated === "number") {
        return afterTimeout(animated, stop);
      }

      const timeout = Math.max(
        getElementEndTime(node),
        other ? getElementEndTime(other) : 0,
        related ? getElementEndTime(related) : 0,
      );

      if (!timeout) {
        if (open) {
          store.setState("animated", false);
        }
        stop();
        return;
      }

      // Account for a frame's delay in firing the timeout.
      return afterTimeout(Math.max(timeout - 1000 / 60, 0), stop);
    },
  );

  const wrapInstance: WrapInstance = (element) => {
    // The rendered panel may unmount while the prop hook is still alive.
    if (!isServer) {
      onCleanup(() => setElement(undefined));
    }

    return (
      <DisclosureScopedContextProvider value={store()}>
        {props.wrapInstance ? props.wrapInstance(element) : element()}
      </DisclosureScopedContextProvider>
    );
  };

  const rest = omit(
    props,
    "store",
    "alwaysVisible",
    "unmountOnHide",
    "unstable_otherElement",
  );

  return merge(rest, {
    get id() {
      return id();
    },
    get "data-open"() {
      return props["data-open"] ?? (open() ? "true" : undefined);
    },
    get "data-enter"() {
      return (
        props["data-enter"] ?? (transition() === "enter" ? "true" : undefined)
      );
    },
    get "data-leave"() {
      return (
        props["data-leave"] ?? (transition() === "leave" ? "true" : undefined)
      );
    },
    get hidden() {
      return props.hidden ?? hidden();
    },
    get style(): DisclosureContentProps["style"] {
      const style = props.style;
      if (!hidden()) {
        return style;
      }

      // A discrete display transition would keep the content visible for
      // another duration after the exit animation already finished.
      if (typeof style === "string") {
        const behavior = animated() ? ";transition-behavior:normal" : "";
        return `${style};display:none${behavior}`;
      }

      const hiddenStyle = { ...style, display: "none" } as const;
      if (!animated()) {
        return hiddenStyle;
      }
      if (!style || !hasOwnProperty(style, "transition")) {
        return { ...hiddenStyle, "transition-behavior": "normal" };
      }

      // Solid diffs style keys individually. Removing a longhand on reopen
      // would reset part of an unchanged shorthand. Preserve mixed styles.
      if (TRANSITION_LONGHANDS.some((key) => hasOwnProperty(style, key))) {
        return hiddenStyle;
      }
      return { ...hiddenStyle, transition: "none" };
    },
    get ref() {
      return ref();
    },
    wrapInstance,
  });
}

function DisclosureContentImpl(props: DisclosureContentProps) {
  return createInstance(TagName, useDisclosureContent(props));
}

/**
 * Renders a disclosure panel, optionally unmounting after the exit animation.
 */
export function DisclosureContent<T extends ValidComponent = TagName>(
  props: DisclosureContentProps<T>,
) {
  const store = useDisclosureStoreSource(props, "DisclosureContent");
  const mounted = useStoreState(store, "mounted");

  return (
    <Show when={!props.unmountOnHide || mounted()}>
      <DisclosureContentImpl {...(props as DisclosureContentProps)} />
    </Show>
  );
}

export interface DisclosureContentOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {
  /** Defaults to the nearest DisclosureProvider's store. */
  store?: DisclosureStore;
  /** Keep the content visible even when the disclosure is closed. */
  alwaysVisible?: boolean;
  /** @private Include the dialog backdrop when timing the exit transition. */
  unstable_otherElement?: HTMLElement | null;
  /** Remove closed content from the DOM after its exit animation. */
  unmountOnHide?: boolean;
}

export type DisclosureContentProps<T extends ValidComponent = TagName> = Props<
  T,
  DisclosureContentOptions<T>
>;
