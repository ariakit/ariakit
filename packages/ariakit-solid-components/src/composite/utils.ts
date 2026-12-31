import * as Core from "@ariakit/components/composite/composite-store";
import { callEvent } from "@ariakit/solid-utils";
import { subscribe } from "@ariakit/store";
import {
  getActiveElement,
  getDocument,
  getWindow,
  isElement,
  isTextField,
  isVisible,
} from "@ariakit/utils";
import type { JSX } from "@solidjs/web";
import { createRenderEffect, onCleanup, untrack } from "solid-js";
import type { Accessor } from "solid-js";
import { prepareScrollIntoView } from "../collection/__scroll-into-view.ts";
import type { CompositeStore, CompositeStoreState } from "./composite-store.ts";

export const flipItems = Core.flipItems;
export const findFirstEnabledItem = Core.findFirstEnabledItem;
export const groupItemsByRows = Core.groupItemsByRows;

/** Read focus in the composite's own document or shadow root. */
export function getTreeActiveElement(node?: Node | null) {
  const root = node?.getRootNode();
  if (root && "host" in root && "activeElement" in root) {
    const active = (root as ShadowRoot).activeElement;
    if (active) {
      return active;
    }
  }

  return getActiveElement(node);
}

const unmountingItems = new WeakSet<Element>();

/** Marks the brief window between a focused item's ref cleanup and removal. */
export function markItemUnmounting(element: Element) {
  if (getActiveElement(element) !== element) return;
  unmountingItems.add(element);
  queueMicrotask(() => unmountingItems.delete(element));
}

/** Clears a transient ref cleanup when Solid keeps the same node mounted. */
export function markItemMounted(element: Element) {
  unmountingItems.delete(element);
}

const composingElements = new WeakSet<Element>();

/**
 * Records whether an IME composition is in progress in a composite element or
 * in one of its descendants.
 */
export function markImeComposition(element: Element, composing: boolean) {
  if (composing) {
    composingElements.add(element);
  } else {
    composingElements.delete(element);
  }
}

/**
 * Runs a callback while preserving the composite element's own scroll position.
 *
 * When virtual focus briefly moves DOM focus from a text input to an item and
 * back, browsers reset the input's internal scroll position (e.g. scrollLeft).
 * Only applies to text field composite elements, to avoid undoing an
 * intentional scroll on scrollable containers.
 */
function withCompositeScrollPreserved(
  store: CompositeStore,
  callback: () => void,
) {
  const { virtualFocus, compositeElement } = store.getState();
  if (!virtualFocus || !compositeElement || !isTextField(compositeElement)) {
    callback();
    return;
  }

  const savedScrollLeft = compositeElement.scrollLeft;
  const savedScrollTop = compositeElement.scrollTop;
  callback();
  compositeElement.scrollLeft = savedScrollLeft;
  compositeElement.scrollTop = savedScrollTop;
}

/**
 * The popup the composite's items live in, when the composite store is also a
 * popup store, as it is for combobox, select and menu.
 */
function getPopupElement(store: CompositeStore) {
  const state = store.getState();
  if (!("contentElement" in state)) return null;

  // Narrowing through `in` widens this to `unknown`, but every store that has
  // the key holds an element or null in it.
  return state.contentElement as HTMLElement | null;
}

/**
 * Whether DOM focus is currently inside the composite: on the composite element
 * itself, on one of its items, or anywhere in its popup.
 */
export function ownsFocus(store: CompositeStore) {
  const { compositeElement } = store.getState();
  const activeElement = getTreeActiveElement(compositeElement);
  if (!activeElement) return false;
  if (compositeElement?.contains(activeElement)) return true;
  if (isItem(store, activeElement)) return true;

  // Items are only recognizable once they register, which is a commit after
  // they mount, and the composite element can sit outside the popup, so neither
  // check above covers an option that has just focused itself.
  return !!getPopupElement(store)?.contains(activeElement);
}

export interface PresentItemParams {
  store: CompositeStore;
  /**
   * The item to present. Defaults to whichever item is active when the
   * presentation runs, which lets an item that hasn't registered yet resolve
   * later. When given, moving to a different item abandons the presentation,
   * because the user has moved on.
   */
  id?: string | null;
  /** Whether to move DOM focus to the item. */
  focus?: boolean;
  /**
   * Whether to bring the item into view only when it is marked as a
   * presentation target. Focus, when requested, still moves either way.
   */
  markedOnly?: boolean;
  /** Whether to abandon the presentation if the composite loses DOM focus. */
  requireFocus?: boolean;
  /**
   * The element whose focus `requireFocus` tracks. Defaults to the element
   * focused when the presentation starts, as seen from the composite element.
   * @private
   */
  focusOwner?: Element | null;
  /**
   * Determines how the item is scrolled into view when it's presented.
   * @private
   */
  scrollIntoView?: (element: HTMLElement) => void;
  /**
   * Called at most once, when this presentation is finished with the request:
   * by carrying it out, or by giving up on it. An uncalled `onConsume` means
   * the request is still waiting, so a caller that cancels can hand it on.
   * @private
   */
  onConsume?: () => void;
}

/**
 * Focuses a composite item without scrolling, then brings it into view after
 * any containing popup has been positioned. Returns a function that cancels a
 * pending presentation.
 */
function presentItem({
  store,
  id,
  focus,
  markedOnly,
  requireFocus,
  focusOwner,
  scrollIntoView,
  onConsume,
}: PresentItemParams) {
  let element: HTMLElement | null = null;
  let resolvedId: string | undefined;
  let focused = false;
  let focusLeftElement = false;
  let done = false;
  let wasMounted = false;
  let wasOpen = false;
  let focusDropped = false;
  const compositeAtStart = store.getState().compositeElement;
  const activeAtStart = getTreeActiveElement(compositeAtStart);
  const owner = requireFocus ? focusOwner || activeAtStart : null;

  // Only focus that would leave the control itself is this widget's to
  // withhold, and that is decided once rather than per pass.
  // https://github.com/ariakit/ariakit/pull/7098#discussion_r3742291859
  const startedOnComposite = !!compositeAtStart?.contains(activeAtStart);

  const stillOwnsFocus = (target: HTMLElement) => {
    if (!owner) return true;
    const activeElement = getTreeActiveElement(owner);

    // Whoever asked for this still has focus.
    if (activeElement === owner) return true;
    // Item/container handoffs still belong to the composite; only focus leaving
    // it abandons the request. Popup descendants remain a known gray area:
    // https://github.com/ariakit/ariakit/issues/7018
    if (activeElement === target) return true;
    return ownsFocus(store);
  };

  // Check state even before the item renders so closed popups cannot leave a
  // pending request behind.
  const abandonedByState = (state: ReturnType<typeof store.getState>) => {
    // Latching distinguishes a popup that closed from one that never opened,
    // such as an `alwaysVisible` menu.
    if ("mounted" in state) {
      if (state.mounted) {
        wasMounted = true;
      } else if (wasMounted) {
        return true;
      }
    }

    // `mounted` stays true for the whole exit transition of an animated popup,
    // so it can't see a close on its own.
    if ("open" in state) {
      if (state.open) {
        wasOpen = true;
      } else if (wasOpen) {
        return true;
      }
    }

    // The user moved on. Clearing the active item doesn't count: the composite
    // does that itself when its element takes focus, while the item it was
    // showing is still the one worth presenting.
    if (id == null) return false;
    if (state.activeId == null) return false;
    return state.activeId !== (resolvedId ?? id);
  };

  // The user hasn't moved on when only the ID of the item changes, so keep
  // presenting it under its new ID.
  // https://github.com/ariakit/ariakit/issues/9056
  const followItemId = ({ activeId }: ReturnType<typeof store.getState>) => {
    if (activeId == null) return;
    if (!Core.isSameItem(store, resolvedId ?? id, activeId)) return;
    resolvedId = activeId;
  };

  // Whether focusing the item would take DOM focus out of a composite element
  // that isn't in the popup and put it inside a popup that hasn't opened. A
  // collapsed widget keeps focus on itself, the way a native select does while
  // typeahead changes its value. Containment is what separates this from an
  // `alwaysVisible` popup that is its own composite, such as a Menu, where DOM
  // focus is the accessibility cursor and has to follow the active item.
  // https://github.com/ariakit/ariakit/issues/7093
  const entersClosedPopup = (
    state: ReturnType<typeof store.getState>,
    target: HTMLElement,
  ) => {
    if (!("open" in state)) return false;
    if (state.open) return false;

    const popup = getPopupElement(store);
    if (!popup?.contains(target)) return false;

    const { compositeElement } = state;
    if (!compositeElement) return false;
    if (popup.contains(compositeElement)) return false;

    // Focus only reaches a closed popup that is still on screen. Focusing a
    // hidden one is already a no-op, the same reason the scroll below skips it,
    // so withholding there would only keep a request alive for no gain. This
    // reads style, so it goes last.
    return isVisible(target);
  };

  // Follow the active item only until one resolves, then pin its logical id so
  // a replacement node can be found without presenting a different item.
  const resolveElement = (state: ReturnType<typeof store.getState>) => {
    const targetId = resolvedId ?? (id === undefined ? state.activeId : id);
    const item = getEnabledItem(store, targetId);
    if (!item?.element?.isConnected) return null;

    resolvedId = item.id;
    return item.element;
  };

  let removeFocusListeners: (() => void) | undefined;
  let cancelScroll: (() => void) | undefined;
  let unsubscribe: (() => void) | undefined;

  const cancel = () => {
    done = true;
    removeFocusListeners?.();
    cancelScroll?.();
    unsubscribe?.();
  };

  let consumed = false;

  const consume = () => {
    if (consumed) return;
    consumed = true;
    onConsume?.();
  };

  // `settle` consumes the request; `cancel` hands it on. A presentation the
  // caller already cancelled has handed its request on, so settling it
  // afterwards must not take it back.
  const settle = () => {
    cancelScroll?.();
    if (done) return;
    consume();
    return cancel();
  };

  const present = () => {
    if (done) return;
    const state = store.getState();
    followItemId(state);
    if (abandonedByState(state)) {
      return settle();
    }

    let restoreFocus = false;
    if (!element) {
      // The item may not have rendered yet, so keep waiting for it.
      element = resolveElement(state);
      if (!element) return;
    } else if (!element.isConnected) {
      restoreFocus =
        focused &&
        !focusLeftElement &&
        getActiveElement(element) === getDocument(element).body;

      // Re-resolve once so a same-id replacement can be presented without
      // keeping a permanently removed item pending. An earlier layout-effect
      // wake may still beat passive item registration.
      // https://github.com/ariakit/ariakit/pull/7030#discussion_r3703432937
      element = resolveElement(state);
      if (!element) {
        return settle();
      }
    }

    // Removing the focused node parks focus on `body`; restore only when ref
    // cleanup identified removal. Explicit blur stays latched until this
    // logical item regains focus.
    // https://github.com/ariakit/ariakit/pull/7030#discussion_r3703432809
    if (restoreFocus) {
      focused = false;
    } else if (!stillOwnsFocus(element)) {
      return settle();
    }

    // Moving DOM focus during an IME composition commits the composing text.
    // With virtual focus, DOM focus only visits the item to fire its focus
    // events, so the visit is dropped rather than deferred to the end of the
    // composition, when the user is still typing. The rest of the presentation
    // still runs.
    // https://github.com/ariakit/ariakit/issues/8741
    const { compositeElement } = state;
    const composing =
      !!compositeElement && composingElements.has(compositeElement);
    if (focus && !focused && state.virtualFocus && composing) {
      focusDropped = true;
    }

    // Only the focus half is withheld: a list that is already on screen still
    // scrolls to the item the user just made active.
    const focusWithheld =
      focus &&
      !focusDropped &&
      startedOnComposite &&
      entersClosedPopup(state, element);

    // A request parked on positioning keeps presenting the item it resolved,
    // because the popup is open and the wait is short. This one waits for the
    // popup to open at all, so the user has time to pick another item, and the
    // focus it still owes would land on the wrong one.
    if (focusWithheld) {
      const { activeId } = state;
      if (activeId != null && activeId !== resolvedId) {
        return settle();
      }
    }
    if (focus && !focused && !focusWithheld && !focusDropped) {
      focused = true;
      // Recorded before the focus call, so a handler that reaches back into the
      // store and starts a new request doesn't get this one's consumption.
      consume();
      focusLeftElement = false;

      const itemElement = element;
      removeFocusListeners?.();

      const onBlur = () => {
        focusLeftElement = !unmountingItems.has(itemElement);
      };

      const onFocus = () => {
        focusLeftElement = false;
      };

      itemElement.addEventListener("blur", onBlur);
      itemElement.addEventListener("focus", onFocus);
      removeFocusListeners = () => {
        itemElement.removeEventListener("blur", onBlur);
        itemElement.removeEventListener("focus", onFocus);
      };
      withCompositeScrollPreserved(store, () => {
        untrack(() => itemElement.focus({ preventScroll: true }));
      });

      // Focus handlers run synchronously and can reach back into the store, so
      // a nested pass may have given up in the meantime.
      if (done) return;
    }

    // Focus may move immediately, but scrolling is reserved for an explicit
    // presentation target; hover and stale active ids must not move the page.
    if (markedOnly && !element.hasAttribute("data-autofocus")) {
      // A withheld request still owes focus, so keep it pending. Only a request
      // with nothing left to give is finished here.
      if (focusWithheld) return;
      return settle();
    }

    // The item can't be shown yet: a popup that is still hidden while closed,
    // or one that hasn't been positioned yet, would be scrolled to no visible
    // effect or to the wrong place.
    if (!isVisible(element)) return;
    if ("unstable_placing" in state && state.unstable_placing) return;

    // Withheld focus keeps the request alive, so opening the popup still gives
    // the item the focus this pass skipped. Scrolling again while it waits only
    // repeats a nearest-edge scroll, since a closed popup never takes the
    // centering branch, so it settles unless something else moved the list.
    if (!focusWithheld) {
      settle();
    }

    const scrollTarget = element;
    cancelScroll?.();
    cancelScroll = prepareScrollIntoView({
      element: scrollTarget,
      isCurrent: () => {
        const state = store.getState();
        followItemId(state);
        if (abandonedByState(state)) return false;
        if (state.activeId !== resolvedId) return false;
        return stillOwnsFocus(scrollTarget);
      },
    });
    if (scrollIntoView) {
      scrollIntoView(element);
      return;
    }

    element.scrollIntoView({ block: "nearest", inline: "nearest" });
  };

  // `mounted` and `unstable_placing` live on the merged popup store, which the
  // store type doesn't declare. Naming them keeps the store's keyed listener
  // fast path, which an all-keys subscription would disable for every update
  // while a presentation is pending.
  const keys = [
    "activeId",
    "items",
    "mounted",
    "open",
    "unstable_placing",
  ] as Array<keyof CompositeStoreState>;
  unsubscribe = subscribe(store, keys, present);
  present();

  // `settle` rides along so a caller that is retiring this presentation, rather
  // than handing its request on, can say so.
  return Object.assign(cancel, { settle });
}

/**
 * Replace pending presentations and release them when the owner or store
 * changes.
 */
export function usePresentItem(source: Accessor<CompositeStore | undefined>) {
  let current: ReturnType<typeof presentItem> | undefined;
  let disposed = false;

  createRenderEffect(source, () => () => {
    current?.();
    current = undefined;
  });

  onCleanup(() => {
    disposed = true;
  });

  return (params: Omit<PresentItemParams, "store">) => {
    if (disposed) return;
    const store = untrack(source);
    if (!store) return;

    current?.settle();
    current = presentItem({ store, ...params });
    return current;
  };
}

/**
 * Returns the store item with the given id (enabled or not), or `null`.
 */
export function getEnabledItem(store: CompositeStore, id?: string | null) {
  if (!id) return null;
  return store.item(id) || null;
}

/**
 * Selects text field contents even if it's a content editable element.
 */
export function selectTextField(element: HTMLElement, collapseToEnd = false) {
  if (isTextField(element)) {
    element.setSelectionRange(
      collapseToEnd ? element.value.length : 0,
      element.value.length,
    );
  } else if (element.isContentEditable) {
    const selection = getDocument(element).getSelection();
    selection?.selectAllChildren(element);
    if (collapseToEnd) {
      selection?.collapseToEnd();
    }
  }
}

const FOCUS_SILENTLY = Symbol("FOCUS_SILENTLY");
type FocusSilentlyElement = HTMLElement & { [FOCUS_SILENTLY]?: boolean };

/**
 * Focus an element with a flag. The `silentlyFocused` function needs to be
 * called later to check if the focus was silenced and to reset this state.
 */
export function focusSilently(element: FocusSilentlyElement) {
  element[FOCUS_SILENTLY] = true;
  element.focus({ preventScroll: true });
}

/**
 * Checks whether the element has been focused with the `focusSilently` function
 * and resets the state.
 */
export function silentlyFocused(element: FocusSilentlyElement) {
  const isSilentlyFocused = element[FOCUS_SILENTLY];
  delete element[FOCUS_SILENTLY];
  return isSilentlyFocused;
}

/**
 * Determines whether the element is a composite item.
 */
export function isItem(
  store: CompositeStore,
  element?: EventTarget | null,
  exclude?: Element,
) {
  if (!isElement(element)) return false;
  if (element === exclude) return false;

  const item = store.item(element.id);
  if (!item) return false;
  if (exclude && item.element === exclude) return false;
  return true;
}

// Solid's focus and blur handlers are native and don't bubble. Use focusin and
// focusout for delegation, giving handlers the same cancellable focus event
// through capture, the item, and the composite.
const focusEvents = new WeakMap<FocusEvent, FocusEvent>();

export function callFocusEvent<T extends HTMLElement>(
  handler: JSX.FocusEventHandlerUnion<T, FocusEvent> | undefined,
  source: FocusEvent,
) {
  let event = focusEvents.get(source);
  if (!handler) {
    return event?.defaultPrevented || source.defaultPrevented;
  }
  if (!event) {
    const { FocusEvent } = getWindow(source.currentTarget as T);
    event = new FocusEvent(source.type === "focusin" ? "focus" : "blur", {
      bubbles: true,
      cancelable: true,
      relatedTarget: source.relatedTarget,
      view: source.view,
    });
    Object.defineProperty(event, "target", { value: source.target });
    focusEvents.set(source, event);
  }

  Object.defineProperty(event, "currentTarget", {
    configurable: true,
    value: source.currentTarget,
  });
  callEvent(
    handler as JSX.EventHandlerUnion<T, FocusEvent>,
    event as Parameters<JSX.EventHandler<T, FocusEvent>>[0],
  );
  if (event.cancelBubble) {
    source.stopPropagation();
  }

  return event.defaultPrevented || source.defaultPrevented;
}
