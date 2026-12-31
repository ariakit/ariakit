import { useStoreState } from "@ariakit/solid-store";
import { callEvent, createInstance } from "@ariakit/solid-utils";
import type { Props, WrapInstance } from "@ariakit/solid-utils";
import { sync } from "@ariakit/store";
import { invariant } from "@ariakit/utils";
import type { BooleanOrCallback } from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import {
  createContext,
  createEffect,
  createMemo,
  createRenderEffect,
  merge,
  omit,
  untrack,
  useContext,
} from "solid-js";
import { createDialogComponent } from "../dialog/dialog.tsx";
import { useEscapeClose } from "../dialog/utils/__use-escape-close.ts";
import type { PopoverOptions } from "../popover/popover.tsx";
import { usePopover } from "../popover/popover.tsx";
import { useHoverIntent } from "./__hover-intent.ts";
import {
  HovercardScopedContextProvider,
  useHovercardProviderContext,
} from "./hovercard-context.tsx";
import type { HovercardStore } from "./hovercard-store.ts";

const TagName = "div";
type TagName = typeof TagName;

type Register = (element: HTMLElement) => () => void;
const NestedHovercardContext = createContext<Register | null>(null);

/** Returns props for a popover that stays open during hover intent. */
export function useHovercard<T extends ValidComponent = TagName>(
  props?: HovercardProps<T>,
): Props<T>;
export function useHovercard(props: HovercardProps = {}) {
  const context = useHovercardProviderContext();
  const store = createMemo(() => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "Hovercard must receive a `store` prop or be wrapped in a HovercardProvider component.",
    );

    return store;
  });

  const mounted = useStoreState(store, "mounted");
  const element = useStoreState(store, "contentElement");
  const content = createMemo(() => {
    const node = mounted() && element();
    if (!node) return null;
    if (node.hasAttribute("data-portal-placeholder")) return null;
    return node;
  });

  const nested: HTMLElement[] = [];
  const clearHideTimeout = useHoverIntent(props, store, content, nested);
  const parent = useContext(NestedHovercardContext);

  // Non-portal descendants are already in the event's composed path.
  createRenderEffect(
    () => (!props.modal && props.portal ? content() : null),
    (node) => (node ? parent?.(node) : undefined),
  );

  const register: Register = (node) => {
    clearHideTimeout();
    nested.push(node);
    const unregister = parent?.(node);

    return () => {
      clearHideTimeout();
      nested.splice(nested.indexOf(node), 1);
      unregister?.();
    };
  };

  const wrapInstance: WrapInstance = (render) => (
    <HovercardScopedContextProvider value={store()}>
      <NestedHovercardContext value={register}>
        {props.wrapInstance ? props.wrapInstance(render) : render()}
      </NestedHovercardContext>
    </HovercardScopedContextProvider>
  );

  // A stale hide can be pending during the exit animation. Reopening by
  // keyboard or another trigger starts a new interaction.
  createRenderEffect(store, (store) => {
    const reset = () => {
      if (!store.getState().open) {
        store.setAutoFocusOnShow(false);
      }
    };

    const stop = sync(store, ["open"], ({ open }) => {
      if (open) {
        clearHideTimeout();
      } else {
        reset();
      }
    });

    return () => {
      stop();
      reset();
    };
  });

  const autoFocus = useStoreState(store, "autoFocusOnShow");
  // Restore focus only if the user entered the card. Dialog reads this again in
  // a microtask after closing, so reset it on the next mount.
  let focused = false;

  createEffect(mounted, (mounted) => {
    if (mounted) {
      focused = false;
    }
  });

  const onFocusIn: JSX.EventHandler<HTMLDivElement, FocusEvent> = (event) => {
    callEvent(props.onFocusIn, event);
    if (!event.defaultPrevented) {
      focused = true;
    }
  };

  const escape = useEscapeClose({
    get hideOnEscape() {
      return props.hideOnEscape ?? true;
    },
    onClose(event) {
      untrack(() => props.onClose?.(event));
    },
    onEscapeClose() {
      // Returning focus to an anchor can show the card again on the next frame.
      const current = untrack(store);

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (current.getState().open) {
            current.hide();
          }
        });
      });
    },
  });

  return usePopover(
    merge(omit(props, "hideOnHoverOutside", "disablePointerEventsOnApproach"), {
      get store() {
        return store();
      },
      get autoFocusOnShow() {
        return props.autoFocusOnShow ?? (!!props.modal || autoFocus());
      },
      get autoFocusOnHide() {
        return props.autoFocusOnHide ?? focused;
      },
      get finalFocus() {
        return props.finalFocus ?? (() => store().getState().anchorElement);
      },
      get hideWhenAnchorHidden() {
        return props.hideWhenAnchorHidden ?? true;
      },
      hideOnEscape: (event: KeyboardEvent) => escape.hideOnEscape(event),
      onClose: (event: Event) => escape.onClose(event),
      onFocusIn,
      wrapInstance,
    }),
  );
}

const HovercardImpl = createDialogComponent(
  (props: HovercardProps) => createInstance(TagName, useHovercard(props)),
  useHovercardProviderContext,
);

/**
 * Renders a popover shown by hovering its anchor or activating its disclosure.
 */
export function Hovercard<T extends ValidComponent = TagName>(
  props: HovercardProps<T>,
) {
  return <HovercardImpl {...(props as HovercardProps)} />;
}

export interface HovercardOptions<
  T extends ValidComponent = TagName,
> extends PopoverOptions<T> {
  /**
   * Object returned by the
   * [`useHovercardStore`](https://ariakit.com/reference/use-hovercard-store)
   * hook. If not provided, the closest
   * [`HovercardProvider`](https://ariakit.com/reference/hovercard-provider)
   * component's context will be used.
   */
  store?: HovercardStore;
  /**
   * Determines whether the popover should hide when the mouse leaves the
   * popover or the anchor element and there's no _hover intent_, meaning, the
   * mouse isn't moving toward the popover.
   *
   * This can be either a boolean or a callback receiving the mouse move event
   * that initiated the behavior. The callback should return a boolean. When a
   * scroll counts as hover because of the
   * [`hoverOnScroll`](https://ariakit.com/reference/hovercard-anchor#hoveronscroll)
   * prop, the callback receives a `mousemove` event that isn't dispatched. It
   * has only the `clientX` and `clientY` of the resting mouse pointer, so use
   * `document.elementFromPoint` to find the element under it.
   *
   * **Note**: This behavior won't be triggered when the popover or any of its
   * descendants are in focus, or while a press that started on the popover
   * lasts.
   * @default true
   */
  hideOnHoverOutside?: BooleanOrCallback<MouseEvent>;
  /**
   * Determines if the pointer events outside of the popover and its anchor
   * element should be disabled during _hover intent_, that is, when the mouse
   * is moving toward the popover.
   *
   * This is required as these external events may trigger focus on other
   * elements and close the popover while the user is attempting to hover over
   * it.
   *
   * This can be either a boolean or a callback receiving the mouse event
   * happening during hover intent. The callback should return a boolean.
   * @default true
   */
  disablePointerEventsOnApproach?: BooleanOrCallback<MouseEvent>;
  /**
   * @default false
   */
  modal?: PopoverOptions<T>["modal"];
  /**
   * @default true
   */
  hideWhenAnchorHidden?: PopoverOptions<T>["hideWhenAnchorHidden"];
}

export type HovercardProps<T extends ValidComponent = TagName> = Props<
  T,
  HovercardOptions<T>
>;
