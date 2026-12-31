import { useStoreState } from "@ariakit/solid-store";
import {
  callEvent,
  createInstance,
  createMergedRef,
} from "@ariakit/solid-utils";
import type { Options, Props } from "@ariakit/solid-utils";
import {
  isButton,
  isTextField,
  isFocusEventOutside,
  isSelfTarget,
  disableFocusIn,
  getFirstTabbableIn,
  restoreFocusIn,
} from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { createEffect, createSignal, merge, omit } from "solid-js";
import { useCompositeScopedContext } from "./composite-context.tsx";
import type { CompositeStore } from "./composite-store.ts";
import { callFocusEvent, selectTextField } from "./utils.ts";

const TagName = "div";
type TagName = typeof TagName;
type HTMLType = HTMLElementTagNameMap[TagName];

function getFirstTabbable(container: HTMLElement) {
  restoreFocusIn(container);
  const tabbable = getFirstTabbableIn(container);
  disableFocusIn(container);
  return tabbable;
}

export function useCompositeContainer<T extends ValidComponent = TagName>(
  props?: CompositeContainerProps<T>,
): Props<T>;
export function useCompositeContainer(props: CompositeContainerProps = {}) {
  const context = useCompositeScopedContext();
  const store = () => props.store ?? context;
  const [element, setElement] = createSignal<HTMLType>();
  const ref = createMergedRef(props, setElement);
  let opened = false;

  const open = (collapseToEnd = false) => {
    const container = element();
    if (!container) return;

    restoreFocusIn(container);
    const tabbable = getFirstTabbableIn(container);
    if (!tabbable) {
      disableFocusIn(container);
      return;
    }

    opened = true;

    queueMicrotask(() => {
      tabbable.focus();
      if (isTextField(tabbable) || tabbable.isContentEditable) {
        selectTextField(tabbable, collapseToEnd);
      }
    });
  };

  const close = () => {
    const container = element();
    if (!container) return;
    opened = false;
    disableFocusIn(container);
  };

  const renderedItems = useStoreState(store, "renderedItems");

  // Nested composites may not finish disabling their own items until after
  // registration. Wait for the collection to be populated.
  createEffect(
    () => ({ node: element(), items: renderedItems() }),
    ({ node, items }) => {
      if (node && !opened && items?.length) {
        disableFocusIn(node);
      }
    },
  );

  const onFocusIn: JSX.FocusEventHandler<HTMLType, FocusEvent> = (event) => {
    callEvent(props.onFocusIn, event);
    if (callFocusEvent(props.onFocus, event)) return;

    const composite = store();
    if (!composite) return;
    if (isSelfTarget(event)) {
      // The container element itself has received focus. Here we make an
      // additional step in case tabbable elements have been added lazily to the
      // DOM. We get all containers in the current composite element and disable
      // all tabbable elements inside them.
      opened = false;
      const { compositeElement } = composite.getState();
      const selector = "[data-composite-container]";
      const containers =
        compositeElement?.querySelectorAll<HTMLElement>(selector);
      if (containers) {
        for (const container of containers) {
          disableFocusIn(container);
        }
      }
    } else if (!opened) {
      // Otherwise, if any element inside the container has received focus, for
      // example, by a direct user click, we should act as the container has
      // been opened.
      opened = true;
      restoreFocusIn(event.currentTarget);

      // Resets the moves in the store so the composite item will not be focused
      // right after the focusable element inside the container gets focus.
      composite.setState("moves", 0);
    }
  };

  const onFocusOut: JSX.FocusEventHandler<HTMLType, FocusEvent> = (event) => {
    callEvent(props.onFocusOut, event);
    if (callFocusEvent(props.onBlur, event)) return;
    if (isFocusEventOutside(event)) {
      close();
    }
  };

  const onKeyDown: JSX.EventHandler<HTMLType, KeyboardEvent> = (event) => {
    callEvent(props.onKeyDown, event);
    // https://github.com/ariakit/ariakit/issues/6579
    if (event.isComposing) return;

    // Safari may send the confirming Enter after compositionend.
    if (event.keyCode === 229) return;
    if (event.defaultPrevented) return;
    if (event.altKey) return;
    if (event.ctrlKey) return;
    if (event.metaKey) return;
    if (event.shiftKey) return;

    const container = event.currentTarget;
    // Non-space printable and deletion keys enter the editable descendant.
    // Escape returns from any descendant; Enter returns from editable targets.
    if (isSelfTarget(event)) {
      if (event.key.length === 1 && event.key !== " ") {
        const tabbable = getFirstTabbable(container);
        if (!tabbable) return;
        if (isTextField(tabbable) || tabbable.isContentEditable) {
          event.stopPropagation();
          open();
        }
      } else if (event.key === "Delete" || event.key === "Backspace") {
        const tabbable = getFirstTabbable(container);
        if (!tabbable) return;
        if (isTextField(tabbable) || tabbable.isContentEditable) {
          open();

          // Move focus back only when this delete/backspace changes the
          // editable element. If it's already empty, no input event fires;
          // leaving the listener armed would let the next input event steal
          // focus back to the container (#6300).
          //
          // Remove the listener on keyup, before the next key can produce
          // input. The timer is only a fallback for cases where keyup never
          // reaches the container, such as when focus leaves while the key is
          // held; relying on the timer alone can race the next input event.
          const cleanup = () => {
            container.removeEventListener("input", onInput);
            container.removeEventListener("keyup", cleanup);
          };

          const onInput = () => {
            cleanup();
            queueMicrotask(() => container.focus());
          };

          container.addEventListener("input", onInput, { once: true });
          container.addEventListener("keyup", cleanup, { once: true });
          setTimeout(cleanup, 0);
        }
      }
    } else if (event.key === "Escape") {
      queueMicrotask(() => container.focus());
    } else if (event.key === "Enter") {
      const target = event.target as HTMLElement;
      const isInput =
        (target.tagName === "INPUT" && !isButton(target)) ||
        target.tagName === "TEXTAREA";
      if (isInput || target.isContentEditable) {
        event.preventDefault();
        queueMicrotask(() => container.focus());
      }
    }
  };

  const onClick: JSX.EventHandler<HTMLType, MouseEvent> = (event) => {
    callEvent(props.onClick, event);
    if (event.defaultPrevented) return;
    if (isSelfTarget(event) && !event.detail) {
      // A zero-detail click focuses the first tabbable descendant and, when
      // editable, places its caret at the end.
      open(true);
    }
  };

  return merge(
    { "data-composite-container": "" },
    omit(props, "store", "onFocus", "onBlur"),
    {
      get ref() {
        return ref();
      },
      onFocusIn,
      onFocusOut,
      onKeyDown,
      onClick,
    },
  );
}

/**
 * Allows keyboard users to enter and leave controls nested in a composite item.
 */
export function CompositeContainer<T extends ValidComponent = TagName>(
  props: CompositeContainerProps<T>,
) {
  return createInstance(
    TagName,
    useCompositeContainer(props as CompositeContainerProps),
  );
}

export interface CompositeContainerOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {
  store?: CompositeStore;
}

export type CompositeContainerProps<T extends ValidComponent = TagName> = Props<
  T,
  CompositeContainerOptions<T>
>;
