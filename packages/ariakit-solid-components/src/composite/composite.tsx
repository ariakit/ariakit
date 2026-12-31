import { useStoreState } from "@ariakit/solid-store";
import {
  callEvent,
  createInstance,
  createMergedRef,
} from "@ariakit/solid-utils";
import type { Props, WrapInstance } from "@ariakit/solid-utils";
import { subscribe } from "@ariakit/store";
import {
  flatten2DArray,
  reverseArray,
  getActiveElement,
  isTextField,
  fireBlurEvent,
  isSelfTarget,
  hasFocus,
  invariant,
  isFocusable,
} from "@ariakit/utils";
import type { BooleanOrCallback } from "@ariakit/utils";
import { isServer } from "@solidjs/web";
import type { JSX, ValidComponent } from "@solidjs/web";
import {
  createEffect,
  createMemo,
  createRenderEffect,
  createSignal,
  merge,
  omit,
  onCleanup,
  untrack,
} from "solid-js";
import type { FocusableOptions } from "../focusable/focusable.tsx";
import { useFocusable } from "../focusable/focusable.tsx";
import { PendingCompositeElementContext } from "./__item-state.ts";
import { fireProxiedKeyboardEvent } from "./__keyboard-event-proxy.ts";
import { getMoveRequest } from "./__move-request.ts";
import {
  CompositeScopedContextProvider,
  useCompositeProviderContext,
} from "./composite-context.tsx";
import type { CompositeStore, CompositeStoreItem } from "./composite-store.ts";
import {
  callFocusEvent,
  getTreeActiveElement,
  findFirstEnabledItem,
  getEnabledItem,
  groupItemsByRows,
  isItem,
  markImeComposition,
  ownsFocus,
  silentlyFocused,
  usePresentItem,
} from "./utils.ts";

const TagName = "div";
type TagName = typeof TagName;
type HTMLType = HTMLElementTagNameMap[TagName];

function isGrid(items: CompositeStoreItem[]) {
  return items.some((item) => !!item.rowId);
}

function isPrintableKey(event: KeyboardEvent): boolean {
  const target = event.target as Element | null;
  if (target && !isTextField(target)) return false;
  return event.key.length === 1 && !event.ctrlKey && !event.metaKey;
}

function isModifierKey(event: KeyboardEvent) {
  return (
    event.key === "Shift" ||
    event.key === "Control" ||
    event.key === "Alt" ||
    event.key === "Meta"
  );
}

function findFirstEnabledItemInTheLastRow(items: CompositeStoreItem[]) {
  return findFirstEnabledItem(
    flatten2DArray(reverseArray(groupItemsByRows(items))),
  );
}

type KeyEvent = Parameters<JSX.EventHandler<HTMLType, KeyboardEvent>>[0];
type Focus = Parameters<JSX.FocusEventHandler<HTMLType, FocusEvent>>[0];
type Composition = Parameters<JSX.EventHandler<HTMLType, CompositionEvent>>[0];

export interface CompositeOptions<
  T extends ValidComponent = TagName,
> extends FocusableOptions<T> {
  /** Defaults to the closest CompositeProvider. */
  store?: CompositeStore;
  /**
   * Own the composite element, focus moves and ARIA state. Defaults to true.
   */
  composite?: boolean;
  /** Focus the target of a move. Defaults to true. */
  focusOnMove?: boolean;
  /** Move from the container when a navigation key is pressed. */
  moveOnKeyPress?: BooleanOrCallback<
    KeyboardEvent & { currentTarget: HTMLElement }
  >;
  unstable_scrollIntoView?: (element: HTMLElement) => void;
  onFocusCapture?: JSX.FocusEventHandlerUnion<HTMLElement, FocusEvent>;
  onBlurCapture?: JSX.FocusEventHandlerUnion<HTMLElement, FocusEvent>;
  onKeyDownCapture?: JSX.EventHandlerUnion<HTMLElement, KeyboardEvent>;
  onKeyUpCapture?: JSX.EventHandlerUnion<HTMLElement, KeyboardEvent>;
}

export type CompositeProps<T extends ValidComponent = TagName> = Props<
  T,
  CompositeOptions<T>
>;

/** Returns props for a composite with roving tabindex or virtual focus. */
export function useComposite<T extends ValidComponent = TagName>(
  props?: CompositeProps<T>,
): Props<T>;
export function useComposite(props: CompositeProps = {}) {
  const context = useCompositeProviderContext();

  const source = () => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "Composite must receive a `store` prop or be wrapped in a CompositeProvider component.",
    );

    return store;
  };

  const composite = () => props.composite !== false;
  const owner = () => (composite() ? source() : undefined);
  const [element, setElement] = createSignal<HTMLType | undefined>(undefined, {
    ownedWrite: true,
  });
  let previousElement: HTMLElement | null = null;
  const present = usePresentItem(source);
  const pending = untrack(composite)
    ? {
        get store() {
          return source();
        },
        pending: true,
      }
    : null;
  let scheduleFocusUpdate: (() => void) | undefined;

  const onFocusCapture = (event: FocusEvent) => {
    scheduleFocusUpdate?.();
    if (callFocusEvent(props.onFocusCapture, event)) return;
    if (!source().getState().virtualFocus) return;

    const silent = silentlyFocused(event.currentTarget as HTMLElement);
    if (isSelfTarget(event) && silent) {
      previousElement = event.relatedTarget as HTMLElement | null;
      event.stopPropagation();
    }
  };

  const onBlurCapture = (event: FocusEvent) => {
    scheduleFocusUpdate?.();
    if (callFocusEvent(props.onBlurCapture, event)) return;

    const store = source();
    const { virtualFocus, activeId, compositeElement } = store.getState();
    if (!virtualFocus) return;
    if (event.currentTarget !== compositeElement) return;

    const active = getEnabledItem(store, activeId)?.element;
    const next = event.relatedTarget;
    const previous = previousElement;
    previousElement = null;
    if (isSelfTarget(event) && isItem(store, next)) {
      // Keyboard moves update the active ID before blur. Pointer moves update
      // it afterwards, so the current active element is the one losing focus.
      const blur = next === active ? previous : active || previous;
      if (blur && blur !== next) {
        fireBlurEvent(blur, { relatedTarget: next });
      }
      event.stopPropagation();
    } else if (!isItem(store, event.target) && active) {
      fireBlurEvent(active, { relatedTarget: next });
    }
  };

  const proxyKeyboardEvent = (event: KeyboardEvent) => {
    const handler =
      event.type === "keydown" ? props.onKeyDownCapture : props.onKeyUpCapture;
    callEvent(handler, event as KeyEvent);
    if (event.defaultPrevented) return;
    if (event.cancelBubble) return;
    if (event.isComposing) return;

    // Android IMEs may report placeholder keys before composition starts.
    if (event.key === "Process") return;
    if (event.key === "Unidentified") return;
    if (!isSelfTarget(event)) return;
    if (isModifierKey(event)) return;
    if (isPrintableKey(event)) return;

    const store = source();
    const active = getEnabledItem(store, store.getState().activeId)?.element;
    if (!active) return;

    // Hover can activate an item before it has received a focus event.
    if (active !== previousElement) {
      active.focus({ preventScroll: true });
    }
    if (!fireProxiedKeyboardEvent(active, event)) {
      event.preventDefault();
    }

    // The copy bubbles back through the container for non-portalled items.
    if ((event.currentTarget as HTMLElement).contains(active)) {
      event.stopPropagation();
    }
  };

  const ref = createMergedRef(props, setElement);

  createRenderEffect(element, (node) => {
    if (!node) return;
    node.addEventListener("focusin", onFocusCapture, true);
    node.addEventListener("focusout", onBlurCapture, true);
    node.addEventListener("keydown", proxyKeyboardEvent, true);
    node.addEventListener("keyup", proxyKeyboardEvent, true);

    return () => {
      node.removeEventListener("focusin", onFocusCapture, true);
      node.removeEventListener("focusout", onBlurCapture, true);
      node.removeEventListener("keydown", proxyKeyboardEvent, true);
      node.removeEventListener("keyup", proxyKeyboardEvent, true);
    };
  });

  createRenderEffect(
    () => ({ store: owner(), node: element() }),
    ({ store, node }) => {
      if (!store) return;
      if (!node) return;

      store.setCompositeElement(node);
      if (pending) {
        pending.pending = false;
      }

      let focusElement: HTMLElement | null = null;
      let queued = false;
      let disposed = false;

      const schedule = () => {
        if (queued) return;
        queued = true;

        // Read focus after the temporary item-to-container handoff settles.
        queueMicrotask(() => {
          queued = false;
          if (disposed) return;
          if (!store) return;

          const { activeId, compositeElement } = store.getState();
          const target = store.item(activeId)?.element;
          const next =
            compositeElement === node &&
            getTreeActiveElement(node) === node &&
            target?.isConnected &&
            target !== node
              ? target
              : null;
          if (focusElement === next) return;

          focusElement?.removeAttribute("data-focus");
          next?.setAttribute("data-focus", "true");
          focusElement = next;
        });
      };

      scheduleFocusUpdate = schedule;
      const unsubscribe = subscribe(
        store,
        ["activeId", "items", "compositeElement"],
        schedule,
      );

      schedule();

      return () => {
        disposed = true;
        scheduleFocusUpdate = undefined;
        unsubscribe();
        focusElement?.removeAttribute("data-focus");
        previousElement = null;
        if (store.getState().compositeElement === node) {
          store.setCompositeElement(null);
        }
      };
    },
  );

  const virtualFocus = useStoreState(owner, "virtualFocus");
  const activeId = useStoreState(owner, "activeId");
  const activeDescendant = useStoreState(
    () => (virtualFocus() ? owner() : undefined),
    ["items", "activeId"],
    (state) => state && getEnabledItem(source(), state.activeId)?.id,
  );

  // Hover or another direct activeId update may never move DOM focus. Blur the
  // previously focused item unless only its ID changed.
  createRenderEffect(
    () => (virtualFocus() ? { store: source(), id: activeId() } : undefined),
    (state) => {
      if (!state) return;
      if (!previousElement) return;

      const active = getEnabledItem(state.store, state.id)?.element;
      if (active === previousElement) return;

      const previous = previousElement;
      previousElement = null;
      const relatedTarget = active || getActiveElement(previous);
      if (relatedTarget !== previous) {
        untrack(() => fireBlurEvent(previous, { relatedTarget }));
      }
    },
  );

  // A move belongs to the instance that consumed it. A fresh instance can pick
  // up a pending request after a store change or composite handoff.
  const instance = createMemo(() => {
    const store = owner();
    return store && { store };
  });
  const moves = useStoreState(owner, "moves");
  const compositeElement = useStoreState(owner, "compositeElement");

  createEffect(
    () => ({
      current: instance(),
      count: moves(),
      node: compositeElement(),
      focus: props.focusOnMove !== false,
      scrollIntoView: props.unstable_scrollIntoView,
    }),
    ({ current, count, node, focus, scrollIntoView }) => {
      if (!current) return;
      if (!count) return;
      if (!node) return;

      const { store } = current;
      const request = getMoveRequest(store);
      if (request.consumedBy && request.consumedBy !== current) return;

      const { activeId, moves } = store.getState();
      if (moves !== count) return;
      if (activeId !== request.targetId) return;

      const consume = () => {
        if (store.getState().moves === count) {
          request.consumedBy = current;
        }
      };

      if (activeId === null) {
        consume();
        const previous = previousElement;
        previousElement = null;
        if (previous) {
          untrack(() => fireBlurEvent(previous, { relatedTarget: node }));
        }
        if (!hasFocus(node)) {
          if (isFocusable(node)) {
            node.scrollIntoView({ block: "nearest", inline: "nearest" });
          }
          node.focus({ preventScroll: true });
        }

        return;
      }
      if (!focus) return;
      if (activeId == null) return;

      return present({
        id: activeId,
        requireFocus: ownsFocus(store),
        focus: true,
        scrollIntoView,
        onConsume: consume,
      });
    },
  );

  const onCompositionStart = (event: Composition) => {
    markImeComposition(event.currentTarget, true);
    callEvent(props.onCompositionStart, event);
  };

  const onCompositionEnd = (event: Composition) => {
    callEvent(props.onCompositionEnd, event);
    markImeComposition(event.currentTarget, false);
  };

  const onFocusIn = (event: Focus) => {
    callEvent(props.onFocusIn, event);
    if (callFocusEvent(props.onFocus, event)) return;
    if (!composite()) return;
    if (!isSelfTarget(event)) return;

    const store = source();
    const { virtualFocus, activeId } = store.getState();
    const scrollIntoView = props.unstable_scrollIntoView;
    if (!isItem(store, event.relatedTarget)) {
      if (virtualFocus) {
        // Let registration and focus handlers settle before choosing the item.
        queueMicrotask(() => {
          if (owner() !== store) return;
          if (!ownsFocus(store)) return;
          present({
            focus: true,
            markedOnly: true,
            requireFocus: true,
            scrollIntoView,
          });
        });
      } else if (activeId != null) {
        present({
          id: activeId,
          markedOnly: true,
          requireFocus: true,
          scrollIntoView,
        });
      }
    }
    if (!virtualFocus) {
      store.setActiveId(null);
    }
  };

  const onFocusOut = (event: Focus) => {
    callEvent(props.onFocusOut, event);
    callFocusEvent(props.onBlur, event);
  };

  const onKeyDown = (event: KeyEvent) => {
    callEvent(props.onKeyDown, event);
    const store = source();

    // https://github.com/ariakit/ariakit/issues/4388
    if (event.isComposing) return;
    if (event.defaultPrevented) return;
    if (!isSelfTarget(event)) return;

    const { orientation, items, renderedItems, activeId, rtl } =
      store.getState();
    const activeItem = getEnabledItem(store, activeId);
    if (activeItem?.element?.isConnected) return;

    const elementlessActiveItem = activeItem && activeId != null;
    const movementItems = elementlessActiveItem ? items : renderedItems;
    const isVertical = orientation !== "horizontal";
    const isHorizontal = orientation !== "vertical";
    const grid = isGrid(movementItems);

    // If the event is coming from a text field and no item is selected,
    // horizontal keys should perform their default action on the text field
    // instead of moving focus to an item.
    const isHorizontalKey =
      event.key === "ArrowLeft" ||
      event.key === "ArrowRight" ||
      event.key === "Home" ||
      event.key === "End";
    if (isHorizontalKey && isTextField(event.currentTarget)) return;

    const up = () => {
      if (elementlessActiveItem) {
        return store.up({ activeId, renderedItems: movementItems });
      }
      if (grid) {
        const item = findFirstEnabledItemInTheLastRow(renderedItems);
        return item?.id;
      }

      return store.last();
    };

    const right = () => {
      if (elementlessActiveItem) {
        return store.next({ activeId, renderedItems: movementItems });
      }
      return rtl ? store.last() : store.first();
    };

    const down = () => {
      if (elementlessActiveItem) {
        return store.down({ activeId, renderedItems: movementItems });
      }
      return store.first();
    };

    const left = () => {
      if (elementlessActiveItem) {
        return store.previous({ activeId, renderedItems: movementItems });
      }
      return rtl ? store.first() : store.last();
    };

    const keyMap = {
      ArrowUp: (grid || isVertical) && up,
      ArrowRight: (grid || isHorizontal) && right,
      ArrowDown: (grid || isVertical) && down,
      ArrowLeft: (grid || isHorizontal) && left,
      Home: store.first,
      End: store.last,
      PageUp: store.first,
      PageDown: store.last,
    };
    const action = keyMap[event.key as keyof typeof keyMap];
    if (action) {
      const id = action();
      if (id !== undefined) {
        const move = props.moveOnKeyPress;
        if (!(typeof move === "function" ? move(event) : (move ?? true)))
          return;

        event.preventDefault();
        store.move(id);
      }
    }
  };

  // A moving portal may attach its new node before the old one is disposed.
  let generation = 0;

  const wrapInstance: WrapInstance = (render) => {
    const current = ++generation;
    if (!isServer) {
      onCleanup(() => {
        if (current === generation) {
          setElement(undefined);
        }
      });
    }

    return (
      <CompositeScopedContextProvider value={source()}>
        <PendingCompositeElementContext value={pending}>
          {props.wrapInstance ? props.wrapInstance(render) : render()}
        </PendingCompositeElementContext>
      </CompositeScopedContextProvider>
    );
  };

  const rest = omit(
    props,
    "store",
    "composite",
    "focusOnMove",
    "moveOnKeyPress",
    "unstable_scrollIntoView",
    "onKeyDownCapture",
    "onKeyUpCapture",
    "onFocusCapture",
    "onBlurCapture",
    "onFocus",
    "onBlur",
  );

  return useFocusable<TagName>(
    merge(rest, {
      get ref() {
        return ref();
      },
      get focusable() {
        return (
          props.focusable ??
          // Until the ref attaches, items keep their native tab order.
          (!!element() &&
            composite() &&
            (virtualFocus() || activeId() === null))
        );
      },
      get "aria-activedescendant"() {
        return props["aria-activedescendant"] ?? activeDescendant();
      },
      onKeyDown,
      onCompositionStart,
      onCompositionEnd,
      onFocusIn,
      onFocusOut,
      wrapInstance,
    }),
  );
}

/** Renders a composite widget. */
export function Composite<T extends ValidComponent = TagName>(
  props: CompositeProps<T>,
) {
  return createInstance(TagName, useComposite(props as CompositeProps));
}
