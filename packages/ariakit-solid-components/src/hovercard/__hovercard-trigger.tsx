import {
  callEvent,
  createMergedRef,
  useIsMouseMoving,
} from "@ariakit/solid-utils";
import type { Props, WrapInstance } from "@ariakit/solid-utils";
import { subscribe } from "@ariakit/store";
import {
  addGlobalEventListener,
  contains,
  disabledFromElement,
  disabledFromProps,
  isDownloading,
  isFalsyBooleanCallback,
  isNode,
  isOpeningInNewTab,
} from "@ariakit/utils";
import type { BooleanOrCallback } from "@ariakit/utils";
import { isServer } from "@solidjs/web";
import type { JSX, ValidComponent } from "@solidjs/web";
import {
  createRenderEffect,
  createSignal,
  merge,
  omit,
  onCleanup,
  untrack,
} from "solid-js";
import type { FocusableOptions } from "../focusable/focusable.tsx";
import { useFocusable } from "../focusable/focusable.tsx";
import { addScrollHoverAnchor, isScrollHovered } from "./__scroll-hover.ts";
import type { HovercardStore } from "./hovercard-store.ts";

type HoverEvent = Parameters<JSX.EventHandler<HTMLElement, MouseEvent>>[0];

// Chrome can fire mouseleave when moving from a pseudo-element into its host.
function isMouseStillIn(element: Element, event: MouseEvent) {
  const { relatedTarget } = event;
  return isNode(relatedTarget) && contains(element, relatedTarget);
}

export function useHovercardTrigger<T extends ValidComponent>(
  props: Props<T, HovercardTriggerOptions<T>>,
  defaultTag: string,
): Props<T>;
export function useHovercardTrigger(
  props: Props<"a", HovercardTriggerOptions<"a">>,
  defaultTag: string,
) {
  const [trigger, setTrigger] = createSignal<HTMLAnchorElement | undefined>(
    undefined,
    { ownedWrite: true },
  );
  const ref = createMergedRef(props, setTrigger);
  const isMouseMoving = useIsMouseMoving();
  let cancelShow: (() => void) | undefined;
  let unhover: (() => void) | undefined;
  let blocked = false;

  const blockHover = () => {
    if (props.blockHoverAfterHide !== false && unhover) {
      blocked = true;
    }
  };

  // After a click, blur or Escape, don't show again until the pointer leaves. A
  // composed move reaches us from a shadow root. Mouseleave also covers the
  // case when the pointer exits the document or moves into a frame.
  const hover = (element: HTMLElement) => {
    if (unhover) return;
    const removeMove = addGlobalEventListener(
      "mousemove",
      (event) => {
        if (!event.composedPath().includes(element)) {
          unhover?.();
        }
      },
      true,
    );

    const leave = (event: MouseEvent) => {
      if (isMouseStillIn(element, event)) return;
      unhover?.();
    };

    element.addEventListener("mouseleave", leave);
    unhover = () => {
      removeMove();
      element.removeEventListener("mouseleave", leave);
      unhover = undefined;
      blocked = false;
    };
  };

  createRenderEffect(
    () => ({
      store: props.store,
      element: trigger(),
      anchor: props.setAnchorElement,
    }),
    ({ store, element, anchor }) => {
      if (!element) return;
      if (anchor && !store.getState().anchorElement?.isConnected) {
        store.setAnchorElement(element);
      }

      const unsubscribe = subscribe(store, ["open"], (state, previous) => {
        if (!state.open && previous.open) {
          untrack(blockHover);
        }
      });

      return () => {
        unsubscribe();
        cancelShow?.();
        unhover?.();
        if (store.getState().disclosureElement === element) {
          store.setDisclosureElement(null);
        }
        if (anchor && store.getState().anchorElement === element) {
          store.setAnchorElement(null);
        }
      };
    },
  );

  // A render component can resolve disabled below us. Check Focusable's marker
  // again at the end of the delay in case keyboard access changed.
  const isTrulyDisabled = (element: HTMLElement) => {
    if (props.focusable === false && disabledFromProps(props)) return true;
    return element.getAttribute("data-truly-disabled") === "true";
  };

  const scheduleShow = (element: HTMLElement, isHovering: () => boolean) => {
    const { store, setAnchorElement } = props;
    if (setAnchorElement) {
      store.setAnchorElement(element);
    }
    store.setDisclosureElement(element);

    const { showTimeout, timeout } = store.getState();
    const delay = showTimeout ?? timeout;

    const show = () => {
      if (!isHovering()) return;
      if (isTrulyDisabled(element)) return;
      if (element.closest("[inert]")) return;

      if (setAnchorElement) {
        store.setAnchorElement(element);
      }
      store.show();

      // Dialog can replace a previously captured disclosure while opening.
      queueMicrotask(() => {
        if (
          trigger() === element &&
          props.store === store &&
          element.isConnected
        ) {
          store.setDisclosureElement(element);
        }
      });
    };

    if (!delay) {
      return show();
    }
    cancelShow?.();

    const timer = window.setTimeout(() => {
      cancelShow?.();
      show();
    }, delay);

    // The safe area may stop propagation. Listen in capture while pending.
    const removeLeave = addGlobalEventListener(
      "mouseleave",
      (event) => {
        if (event.target === element && !isMouseStillIn(element, event)) {
          cancelShow?.();
        }
      },
      true,
    );

    cancelShow = () => {
      window.clearTimeout(timer);
      removeLeave();
      cancelShow = undefined;
    };
  };

  const onMouseMove: JSX.EventHandler<HTMLAnchorElement, MouseEvent> = (
    event,
  ) => {
    const element = event.currentTarget;
    hover(element);
    callEvent(props.onMouseMove, event);
    if (event.defaultPrevented) return;
    if (cancelShow) return;
    if (blocked) return;
    if (!isMouseMoving()) return;
    if (isTrulyDisabled(element)) return;
    if (element.closest("[inert]")) return;

    if (disabledFromProps(props) || disabledFromElement(element)) {
      if (isFalsyBooleanCallback(props.unstable_showOnHoverWhenDisabled, event))
        return;
    }
    if (isFalsyBooleanCallback(props.showOnHover, event)) return;
    scheduleShow(element, isMouseMoving);
  };

  createRenderEffect(
    () => ({
      store: props.store,
      enabled: !!props.hoverOnScroll,
      element: trigger(),
    }),
    ({ store, enabled, element }) => {
      if (!enabled) return;
      if (!element) return;

      return addScrollHoverAnchor({
        store,
        getElement: () => element,
        canHover: (event) =>
          !isFalsyBooleanCallback(props.hoverOnScroll, event),
        hover() {
          hover(element);
          blocked = false;
          cancelShow?.();
          if (isTrulyDisabled(element)) return;
          if (element.closest("[inert]")) return;

          // Mouse callbacks don't run for scrolls. Only literal false applies.
          if (disabledFromProps(props) || disabledFromElement(element)) {
            if (props.unstable_showOnHoverWhenDisabled === false) return;
          }
          if (props.showOnHover === false) return;
          if (props.showOnScrollHover?.(element) === false) return;
          scheduleShow(element, () => isScrollHovered(element));
        },
      });
    },
  );

  const onClick: JSX.EventHandler<HTMLAnchorElement, MouseEvent> = (event) => {
    if (event.detail) {
      hover(event.currentTarget);
    }
    callEvent(props.onClick, event);
    cancelShow?.();
    if (event.defaultPrevented) return;
    if (isDownloading(event)) return;
    if (isOpeningInNewTab(event)) return;
    if (isFalsyBooleanCallback(props.hideOnClick ?? false, event)) return;

    blockHover();
    props.store.hide();
  };

  const onBlur: JSX.EventHandler<HTMLAnchorElement, FocusEvent> = (event) => {
    callEvent(props.onBlur, event);
    if (!event.defaultPrevented) {
      blockHover();
    }
  };

  const wrapInstance: WrapInstance = (render) => {
    if (!isServer) {
      onCleanup(() => setTrigger(undefined));
    }
    return props.wrapInstance ? props.wrapInstance(render) : render();
  };

  return useFocusable<"a">(
    merge(
      omit(
        props,
        "store",
        "showOnHover",
        "hoverOnScroll",
        "unstable_showOnHoverWhenDisabled",
        "showOnScrollHover",
        "hideOnClick",
        "blockHoverAfterHide",
        "setAnchorElement",
      ),
      {
        get ref() {
          return ref();
        },
        onMouseMove,
        onClick,
        onBlur,
        wrapInstance,
      },
    ),
    defaultTag,
  );
}

export interface HovercardTriggerOptions<
  T extends ValidComponent = "a",
> extends FocusableOptions<T> {
  store: HovercardStore;
  /** Show after intentional mouse movement. Defaults to true. */
  showOnHover?: BooleanOrCallback<HoverEvent>;
  /** Count scrolling under a resting mouse as hovering. Defaults to false. */
  hoverOnScroll?: BooleanOrCallback<Event>;
  /** @deprecated @private */
  unstable_showOnHoverWhenDisabled?: BooleanOrCallback<HoverEvent>;
  /** Hide on click and wait for the pointer to leave before showing again. */
  hideOnClick?: BooleanOrCallback<HoverEvent>;
  blockHoverAfterHide?: boolean;
  setAnchorElement?: boolean;
  showOnScrollHover?: (element: HTMLElement) => boolean;
}
