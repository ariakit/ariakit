import { sync } from "@ariakit/store";
import { getWindow } from "@ariakit/utils";
import { createRenderEffect, createSignal, onCleanup } from "solid-js";
import type { Accessor } from "solid-js";
import { getTreeActiveElement } from "../composite/utils.ts";
import { autoFocusSelector } from "../dialog/utils/__auto-focus-selector.ts";
import type { ComboboxStore } from "./combobox-store.ts";

const openingMovesBySelect = new WeakMap<HTMLElement, number>();
const scrollItemIntoViewByStore = new WeakMap<
  ComboboxStore,
  (element: HTMLElement) => void
>();
const selectInitialFocusRefByStore = new WeakMap<
  ComboboxStore,
  { readonly current: HTMLElement | null }
>();

function scrollIntoViewNearest(element: HTMLElement) {
  element.scrollIntoView({ block: "nearest", inline: "nearest" });
}

function getSingleVerticalScrollport(element: HTMLElement, popup: HTMLElement) {
  const view = getWindow(element);
  if (!view.getComputedStyle(popup).writingMode.startsWith("horizontal")) {
    return null;
  }

  let scrollport: HTMLElement | null = null;
  let inlineScrollport: HTMLElement | null = null;
  let current = element.parentElement;
  while (current && popup.contains(current)) {
    const style = view.getComputedStyle(current);
    const scrollsVertically =
      style.overflowY !== "visible" && style.overflowY !== "clip";
    if (scrollsVertically && current.scrollHeight > current.clientHeight) {
      if (scrollport) return null;
      scrollport = current;
    }

    const scrollsInline =
      style.overflowX !== "visible" && style.overflowX !== "clip";
    if (scrollsInline && current.scrollWidth > current.clientWidth) {
      if (inlineScrollport) return null;
      inlineScrollport = current;
    }
    if (current === popup) break;
    current = current.parentElement;
  }

  // Centering one element cannot keep an item visible through a different
  // inline scrollport. Native nearest scrolling handles every ancestor.
  if (inlineScrollport && inlineScrollport !== scrollport) return null;
  return scrollport;
}

function centerItemInScrollport(element: HTMLElement, scrollport: HTMLElement) {
  const elementRect = element.getBoundingClientRect();
  const scrollportRect = scrollport.getBoundingClientRect();
  const scaleX = scrollportRect.width / scrollport.offsetWidth || 1;
  const scrollportLeft = scrollportRect.left + scrollport.clientLeft * scaleX;
  const scrollportRight = scrollportLeft + scrollport.clientWidth * scaleX;
  const scrollportWidth = scrollport.clientWidth * scaleX;
  const elementLeftOutside = elementRect.left < scrollportLeft;
  const elementRightOutside = elementRect.right > scrollportRight;

  // Mirror CSSOM View's inline `nearest` rules with physical edges so the
  // start/end behavior remains correct for oversized RTL items.
  const alignLeft =
    (elementLeftOutside &&
      !elementRightOutside &&
      elementRect.width < scrollportWidth) ||
    (elementRightOutside &&
      !elementLeftOutside &&
      elementRect.width > scrollportWidth);
  const alignRight =
    (elementLeftOutside &&
      !elementRightOutside &&
      elementRect.width > scrollportWidth) ||
    (elementRightOutside &&
      !elementLeftOutside &&
      elementRect.width < scrollportWidth);

  // Preserve native inline-nearest behavior without scrolling ancestors outside
  // the popup.
  let left = 0;
  if (alignLeft) {
    left = (elementRect.left - scrollportLeft) / scaleX;
  } else if (alignRight) {
    left = (elementRect.right - scrollportRight) / scaleX;
  }

  const scaleY = scrollportRect.height / scrollport.offsetHeight || 1;
  const elementCenter = elementRect.top + elementRect.height / 2;
  const scrollportCenter =
    scrollportRect.top +
    (scrollport.clientTop + scrollport.clientHeight / 2) * scaleY;
  const top = (elementCenter - scrollportCenter) / scaleY;
  scrollport.scrollBy({ left, top });
}

export function useTrackComboboxSelectPresentation(
  source: Accessor<ComboboxStore>,
) {
  createRenderEffect(source, (store) => {
    if (!store) return;
    // The select stays mounted across the whole open cycle, while virtualized
    // items can mount after navigation. Record the baseline once here so every
    // item compares against the same opening movement without subscribing.
    // Items can read another store object that shares this state, like the one
    // ComboboxProvider creates around a store the select also receives, so the
    // baseline is keyed by the select element that all of them share.
    // https://github.com/ariakit/ariakit/issues/7617
    let openingMoves: number | null = null;

    return sync(store, ["open", "selectElement"], (state) => {
      if (!state.open) {
        openingMoves = null;
        return;
      }

      // Arrow keys move while the popup is still closed. Capture that movement
      // at each open so the opening presentation still centers; only movement
      // after this point should switch back to nearest-edge scrolling. A select
      // element that replaces the previous one while the popup stays open keeps
      // the baseline captured when it opened.
      // https://github.com/ariakit/ariakit/pull/7619#discussion_r4088440311
      openingMoves ??= store.getState().moves;
      const { selectElement } = store.getState();
      if (!selectElement) return;

      openingMovesBySelect.set(selectElement, openingMoves);

      // Runs when the popup closes, the select element changes, or the select
      // unmounts, and removes the entry recorded for this element.
      return () => {
        openingMovesBySelect.delete(selectElement);
      };
    });
  });
}

/**
 * Returns the store's item-scrolling callback. It reads current store state
 * when called, so every item can share one stable callback per store.
 */
export function getScrollItemIntoView(store?: ComboboxStore) {
  if (!store) {
    return scrollIntoViewNearest;
  }

  const cached = scrollItemIntoViewByStore.get(store);
  if (cached) {
    return cached;
  }

  const scrollItemIntoView = (element: HTMLElement) => {
    const { contentElement, moves, selectElement, inputElement } =
      store.getState();
    if (!selectElement) {
      return scrollIntoViewNearest(element);
    }
    if (moves !== openingMovesBySelect.get(selectElement)) {
      return scrollIntoViewNearest(element);
    }
    if (!contentElement?.contains(element)) {
      return scrollIntoViewNearest(element);
    }

    const scrollport = getSingleVerticalScrollport(element, contentElement);
    if (scrollport) {
      return centerItemInScrollport(element, scrollport);
    }
    if (!inputElement || getTreeActiveElement(inputElement) !== inputElement) {
      return scrollIntoViewNearest(element);
    }

    // Placement can finish during the option-to-input focus handoff. Let the
    // input's focus handler redirect focus before scrolling the whole page.
    queueMicrotask(() => {
      const state = store.getState();
      if (!state.open) return;
      if (state.moves !== moves) return;
      if (getTreeActiveElement(inputElement) !== inputElement) return;
      if (store.item(state.activeId)?.element !== element) return;
      scrollIntoViewNearest(element);
    });
  };

  scrollItemIntoViewByStore.set(store, scrollItemIntoView);
  return scrollItemIntoView;
}

/**
 * Returns a ref to the initial focus element of a select popup without an
 * input. It's the item that the user moved to since the popup opened. Until the
 * user moves, it's `null` when the popup has an element to auto focus, such as
 * the selected item, so the dialog focuses that element. Otherwise, it's the
 * active item or, without one, the popup itself. It reads the current store
 * state when accessed, so the popup's delayed initial focus can find the
 * element without subscribing to movement. Each store gets one stable ref,
 * because the dialog runs its initial focus again whenever `initialFocus`
 * changes.
 */
export function getSelectInitialFocusRef(store: ComboboxStore) {
  const cached = selectInitialFocusRefByStore.get(store);
  if (cached) {
    return cached;
  }

  const ref: { readonly current: HTMLElement | null } = {
    get current() {
      const { activeId, contentElement, moves, selectElement } =
        store.getState();
      if (!selectElement) return null;

      // The baseline includes the arrow key that opened the popup, so only a
      // move made in the open popup counts.
      const openingMoves = openingMovesBySelect.get(selectElement);
      const moved = openingMoves != null && moves !== openingMoves;
      const activeItem = store.item(activeId)?.element;
      if (moved && activeItem) {
        return activeItem;
      }
      if (!contentElement) return null;
      if (contentElement.querySelector(autoFocusSelector)) return null;

      // The dialog would otherwise focus the first tabbable element, which may
      // be outside the list, like a dismiss button. The popup sends focus to
      // the select, which clears the active item with real focus.
      // https://github.com/ariakit/ariakit/issues/7626
      return activeItem || contentElement;
    },
  };
  selectInitialFocusRefByStore.set(store, ref);

  return ref;
}

/**
 * Track IDs and roles assigned by a custom render function or another
 * component.
 */
export function useAttribute(
  node: Accessor<HTMLElement | null | undefined>,
  name: "id" | "role",
) {
  const [attribute, setAttribute] = createSignal(() => {
    const element = node();
    if (!element) return;

    const read = () => element.getAttribute(name) ?? undefined;
    const observer = new (getWindow(element).MutationObserver)(() =>
      setAttribute(read()),
    );
    observer.observe(element, { attributeFilter: [name] });
    onCleanup(() => observer.disconnect());

    return read();
  });

  return attribute;
}

// Only release our own node. A replacement may have claimed the slot before the
// previous renderer or provider was disposed.
export function useComboboxElement<T extends HTMLElement>(
  source: Accessor<ComboboxStore | undefined>,
  key:
    | "inputElement"
    | "selectElement"
    | "selectLabelElement"
    | "labelElement"
    | "contentElement"
    | "compositeElement",
  element: Accessor<T | undefined>,
) {
  createRenderEffect(
    () => ({ store: source(), node: element() }),
    ({ store, node }) => {
      if (!store) return;
      if (!node) return;

      store.setState(key, node);

      return () => {
        if (store.getState()[key] === node) {
          store.setState(key, null);
        }
      };
    },
  );
}
