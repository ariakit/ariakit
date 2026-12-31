import { useStoreState } from "@ariakit/solid-store";
import { callEvent, createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import { sync } from "@ariakit/store";
import {
  chain,
  hasFocusWithin,
  invariant,
  isFalsyBooleanCallback,
} from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { createMemo, createRenderEffect, merge } from "solid-js";
import { disclosureContentIds } from "../disclosure/disclosure-context.tsx";
import { useHovercardTrigger } from "../hovercard/__hovercard-trigger.tsx";
import type { HovercardAnchorOptions } from "../hovercard/hovercard-anchor.tsx";
import { globalStore, hidingStores, setInstant } from "./__global-store.ts";
import { useTooltipProviderContext } from "./tooltip-context.tsx";
import type { TooltipStore } from "./tooltip-store.ts";

const TagName = "div";
type TagName = typeof TagName;

function createRemoveStoreCallback(store: TooltipStore) {
  return () => {
    const { activeStore } = globalStore.getState();
    if (activeStore !== store) return;
    globalStore.setState("activeStore", null);
  };
}

// Sets the store as the active tooltip store and hides the previous one. If a
// tooltip we just hid gets forced open again, we leave the current active store
// in place to avoid a re-entrant loop between forced open tooltips.
function activateStore(store: TooltipStore) {
  const { activeStore } = globalStore.getState();
  if (activeStore !== store) {
    if (hidingStores.has(store)) return;
    // Focus and other shows reach this too, so the store that becomes active
    // has no mark here. Only the skip window path in the showOnHover method of
    // useTooltipAnchor marks it, after activating it.
    setInstant(store, false);
    hideStore(activeStore);
  }

  globalStore.setState("activeStore", store);
}

// Shows the store and returns whether it was closed. A tooltip that reopens
// during its exit transition stays mounted, so the mounted sync in
// useTooltipAnchor doesn't activate it, and this does instead.
function showStore(store: TooltipStore) {
  const { open, mounted } = store.getState();
  store.show();
  if (open) return false;

  if (mounted) {
    activateStore(store);
  }
  return true;
}

function isEscapeKeyEvent(event: Event) {
  if (!("key" in event)) return false;
  return event.key === "Escape";
}

function hideStore(store: TooltipStore | null) {
  if (!store) return;
  hidingStores.add(store);
  store.hide();

  // Another tooltip replaces this one, so mark it while it's still mounted for
  // its exit transition, including one that already started. This lets CSS skip
  // that transition. Marking it before hide() made Escape flaky on a tooltip
  // shown while others are held open with a controlled open prop (see the
  // ariakit-ui-tooltip sandbox), so the mark comes after hide().
  if (store.getState().mounted) {
    setInstant(store, true);
  }

  // Cleanup runs after `hide()` so controlled `open` props still see this store
  // in `hidingStores` when their batch microtask forces them open again.
  queueMicrotask(() => {
    hidingStores.delete(store);
    // A controlled open prop forced the tooltip open again, so it isn't hiding.
    if (!store.getState().open) return;
    setInstant(store, false);
  });
}

/**
 * Returns props for an element that shows a tooltip on hover or keyboard focus.
 */
export function useTooltipAnchor<T extends ValidComponent = TagName>(
  props?: TooltipAnchorProps<T>,
): Props<T>;
export function useTooltipAnchor(props: TooltipAnchorProps = {}) {
  const context = useTooltipProviderContext();
  const store = createMemo(() => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "TooltipAnchor must receive a `store` prop or be wrapped in a TooltipProvider component.",
    );

    return store;
  });

  let returningFocus = false;

  createRenderEffect(store, (store) => {
    const remove = createRemoveStoreCallback(store);

    return chain(
      remove,
      sync(store, ["open"], ({ open }) => {
        const { contentElement } = store.getState();
        if (open) return;
        if (!contentElement) return;
        if (!hasFocusWithin(contentElement)) return;

        // Suppress only the return from this tooltip. Closing a menu that
        // shares its trigger should still reveal the tooltip on keyboard focus.
        returningFocus = true;
        const timer = setTimeout(() => {
          returningFocus = false;
        });

        return () => {
          clearTimeout(timer);
          returningFocus = false;
        };
      }),
      sync(store, ["mounted"], (state) => {
        if (state.mounted) {
          activateStore(store);
          return;
        }
        if (globalStore.getState().activeStore !== store) return;

        // Keep the skip window alive after the exit transition finishes.
        const timer = setTimeout(remove, store.getState().skipTimeout);
        return () => clearTimeout(timer);
      }),
    );
  });

  // Focusable dispatches a new cancellable focus-visible event on the next
  // frame. Remember if this focus came from Dialog's restoration step.
  let returnedFocus = false;

  const onFocus: JSX.EventHandler<HTMLDivElement, FocusEvent> = (event) => {
    callEvent(props.onFocus, event);
    returnedFocus = returningFocus;
  };

  const onFocusVisible: NonNullable<TooltipAnchorProps["onFocusVisible"]> = (
    event,
  ) => {
    props.onFocusVisible?.(event);
    if (event.defaultPrevented) return;
    if (isEscapeKeyEvent(event)) return;
    if (returnedFocus && !("key" in event)) return;

    const current = store();
    current.setAnchorElement(event.currentTarget);
    showStore(current);
  };

  const onBlur: JSX.EventHandler<HTMLDivElement, FocusEvent> = (event) => {
    callEvent(props.onBlur, event);
    returnedFocus = false;
    if (event.defaultPrevented) return;
    if (globalStore.getState().activeStore === store()) {
      globalStore.setState("activeStore", null);
    }
  };

  const label = useStoreState(store, ["type", "contentElement"], (state) =>
    state.type === "label" ? state.contentElement : null,
  );

  const showOnHoverIntent = (element: HTMLElement) => {
    if (!globalStore.getState().activeStore) return true;
    // Another anchor can take over the same store while a hide is pending. Set
    // it before skipping the normal delayed show path.
    const current = store();
    current.setAnchorElement(element);
    if (showStore(current)) {
      setInstant(current, true);
    }

    return false;
  };

  return useHovercardTrigger<TagName>(
    merge(props, {
      get store() {
        return store();
      },
      get "aria-labelledby"() {
        if (props["aria-labelledby"] != null) {
          return props["aria-labelledby"];
        }
        if (props["aria-label"] != null) return undefined;

        const node = label();
        if (!node) return undefined;
        return disclosureContentIds.get(node)?.() || node.id;
      },
      onFocus,
      onFocusVisible,
      onBlur,
      setAnchorElement: true,
      showOnHover(
        event: Parameters<JSX.EventHandler<HTMLElement, MouseEvent>>[0],
      ) {
        if (isFalsyBooleanCallback(props.showOnHover, event)) return false;
        return showOnHoverIntent(event.currentTarget);
      },
      showOnScrollHover(element: HTMLElement) {
        return props.showOnHover !== false && showOnHoverIntent(element);
      },
    }),
    TagName,
  );
}

/** Renders an anchor that shows a tooltip on hover or keyboard focus. */
export function TooltipAnchor<T extends ValidComponent = TagName>(
  props: TooltipAnchorProps<T>,
) {
  return createInstance(TagName, useTooltipAnchor(props as TooltipAnchorProps));
}

export interface TooltipAnchorOptions<
  T extends ValidComponent = TagName,
> extends HovercardAnchorOptions<T> {
  store?: TooltipStore;
}

export type TooltipAnchorProps<T extends ValidComponent = TagName> = Props<
  T,
  TooltipAnchorOptions<T>
>;
