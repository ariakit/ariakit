import {
  callEvent,
  useIsMouseMoving,
  createInstance,
  createMergedRef,
} from "@ariakit/solid-utils";
import type { Options, Props } from "@ariakit/solid-utils";
import {
  contains,
  hasFocus,
  hasFocusWithin,
  invariant,
  isElement,
  isFalsyBooleanCallback,
} from "@ariakit/utils";
import type { BooleanOrCallback } from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { createMemo, merge, omit } from "solid-js";
import { useCompositeScopedContext } from "./composite-context.tsx";
import type { CompositeStore } from "./composite-store.ts";

const TagName = "div";
type TagName = typeof TagName;
type MouseHandler = JSX.EventHandler<HTMLDivElement, MouseEvent>;
type HoverEvent = Parameters<JSX.EventHandler<HTMLElement, MouseEvent>>[0];

const items = new WeakSet<Element>();

function movingToAnotherItem(event: MouseEvent) {
  if (!isElement(event.relatedTarget)) return false;
  let next: Element | null = event.relatedTarget;
  while (next) {
    if (items.has(next)) return true;
    next = next.parentElement;
  }

  return false;
}

export function useCompositeHover<T extends ValidComponent = TagName>(
  props?: CompositeHoverProps<T>,
): Props<T>;
export function useCompositeHover(props: CompositeHoverProps = {}) {
  const context = useCompositeScopedContext();
  const store = createMemo(() => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "CompositeHover must be wrapped in a Composite component.",
    );

    return store;
  });

  const ref = createMergedRef(props, (node) => {
    items.add(node);
  });
  const isMouseMoving = useIsMouseMoving();

  const onMouseMove: MouseHandler = (event) => {
    callEvent(props.onMouseMove, event);
    if (event.defaultPrevented) return;
    if (!isMouseMoving()) return;
    if (isFalsyBooleanCallback(props.focusOnHover, event)) return;

    // Focusing the composite may reset activeId, so do it before activating.
    if (!hasFocusWithin(event.currentTarget)) {
      const element = store().getState().compositeElement;
      if (element && !hasFocus(element)) {
        element.focus({ preventScroll: true });
      }
    }

    store().setActiveId(event.currentTarget.id);
  };

  const onMouseLeave: MouseHandler = (event) => {
    callEvent(props.onMouseLeave, event);
    if (event.defaultPrevented) return;
    if (!isMouseMoving()) return;
    if (
      isElement(event.relatedTarget) &&
      contains(event.currentTarget, event.relatedTarget)
    )
      return;
    if (movingToAnotherItem(event)) return;
    if (isFalsyBooleanCallback(props.focusOnHover, event)) return;
    if (isFalsyBooleanCallback(props.blurOnHoverEnd, event)) return;

    store().setActiveId(null);
    store().getState().compositeElement?.focus({ preventScroll: true });
  };

  return merge(omit(props, "store", "focusOnHover", "blurOnHoverEnd"), {
    get ref() {
      return ref();
    },
    onMouseMove,
    onMouseLeave,
  });
}

/** Activates a composite item on mouse movement without scrolling the page. */
export function CompositeHover<T extends ValidComponent = TagName>(
  props: CompositeHoverProps<T>,
) {
  return createInstance(
    TagName,
    useCompositeHover(props as CompositeHoverProps),
  );
}

export interface CompositeHoverOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {
  store?: CompositeStore;
  /** Focus the hovered item. Defaults to true. */
  focusOnHover?: BooleanOrCallback<HoverEvent>;
  /** Return focus to the composite on mouse leave. Defaults to focusOnHover. */
  blurOnHoverEnd?: BooleanOrCallback<HoverEvent>;
}

export type CompositeHoverProps<T extends ValidComponent = TagName> = Props<
  T,
  CompositeHoverOptions<T>
>;
