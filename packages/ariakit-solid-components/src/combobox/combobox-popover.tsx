import { useStoreState } from "@ariakit/solid-store";
import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import { sync } from "@ariakit/store";
import { getDocument, isFalsyBooleanCallback } from "@ariakit/utils";
import type { BooleanOrCallback } from "@ariakit/utils";
import type { ValidComponent } from "@solidjs/web";
import {
  isStatic,
  untrack,
  createMemo,
  createRenderEffect,
  merge,
  omit,
} from "solid-js";
import { useCompositeTypeahead } from "../composite/composite-typeahead.tsx";
import type { CompositeTypeaheadOptions } from "../composite/composite-typeahead.tsx";
import { createDialogComponent } from "../dialog/dialog.tsx";
import { usePopover } from "../popover/popover.tsx";
import type { PopoverOptions } from "../popover/popover.tsx";
import { getSelectInitialFocusRef } from "./__utils.ts";
import {
  useComboboxProviderContext,
  useComboboxStoreSource,
} from "./combobox-context.tsx";
import { useComboboxList } from "./combobox-list.tsx";
import type { ComboboxListOptions } from "./combobox-list.tsx";
import type { ComboboxStoreSelectedValue } from "./combobox-store.ts";
const TagName = "div";
type TagName = typeof TagName;
function isController(
  target: EventTarget | Element | null,
  ...ids: Array<string | undefined>
) {
  if (!target) return false;
  if ("id" in target) {
    const selector = ids
      .filter(Boolean)
      .map((id) => `[aria-controls~="${id}"]`)
      .join(", ");
    if (!selector) return false;

    return target.matches(selector);
  }

  return false;
}

export function useComboboxPopover<T extends ValidComponent = TagName>(
  props?: ComboboxPopoverProps<T>,
): Props<T>;
export function useComboboxPopover(props: ComboboxPopoverProps = {}) {
  const source = useComboboxStoreSource(
    props,
    "ComboboxPopover",
    useComboboxProviderContext(),
  );

  if (untrack(() => isStatic(props, "store"))) {
    return useContent(props, source);
  }

  // A prop hook can outlive a keyed provider that spreads its result. Give each
  // replacement store its own dialog refs and dismissal subscriptions.
  const current = createMemo(source);

  return merge(
    createMemo(() => {
      const store = current();
      return useContent(merge(props, { store }), () => store);
    }),
  );
}

function useContent(
  props: ComboboxPopoverProps,
  source: () => NonNullable<ComboboxPopoverProps["store"]>,
) {
  const composite = useStoreState(source, "compositeElement");
  const input = useStoreState(source, "inputElement");
  const select = useStoreState(source, "selectElement");
  let hiddenByClickOutside = false;
  let pendingEscape:
    | { event: KeyboardEvent; defaultPrevented: boolean; cancelBubble: boolean }
    | undefined;
  let capture = false;
  let beforeClose = false;
  let rollback: boolean | undefined;
  let baseline: ComboboxStoreSelectedValue = "";

  // Preserve the opening selection until the first move inside the popup.
  createRenderEffect(source, (store) => {
    const initial = store.getState();
    capture = initial.open;
    baseline = initial.selectedValue;

    let openingMoves = initial.moves;

    return sync(store, ["open", "moves", "selectedValue"], (state, prev) => {
      if (!state.open) {
        if (prev.open) {
          beforeClose = capture;
        }
        capture = false;
        return;
      }
      if (!prev.open) {
        capture = rollback ?? true;
        rollback = undefined;
        openingMoves = state.moves;
      }
      if (state.moves !== openingMoves) {
        capture = false;
      }
      if (capture) {
        baseline = state.selectedValue;
      }
    });
  });

  const hideOnEscape = (event: KeyboardEvent) => {
    if (isFalsyBooleanCallback(props.hideOnEscape, event)) return false;
    const marker = {
      event,
      defaultPrevented: event.defaultPrevented,
      cancelBubble: event.cancelBubble,
    };
    pendingEscape = marker;

    // Browsers may flush microtasks between the capture and bubble listeners.
    setTimeout(() => {
      if (pendingEscape === marker) {
        pendingEscape = undefined;
      }
    });

    return true;
  };

  const onClose = (event: Event) => {
    const accepted = pendingEscape;
    pendingEscape = undefined;
    props.onClose?.(event);

    const store = source();
    const state = store.getState();
    if (event.defaultPrevented) {
      if (!state.open) {
        rollback = beforeClose;
        queueMicrotask(() => {
          rollback = undefined;
        });
      }

      return;
    }
    if (!accepted) return;
    if (Array.isArray(state.selectedValue)) return;
    if (accepted.event.defaultPrevented && !accepted.defaultPrevented) return;
    if (accepted.event.cancelBubble && !accepted.cancelBubble) return;
    if (
      isFalsyBooleanCallback(
        props.resetOnEscape ?? state.selectOnMove,
        accepted.event,
      )
    )
      return;
    store.setSelectedValue(baseline);
  };

  const tagKey = useStoreState(
    () => source().tag,
    ["renderedItems"],
    (state) => state?.renderedItems.length,
  );

  const snapshot = createMemo(() => [props.unstable_treeSnapshotKey, tagKey()]);
  const list = useComboboxList<TagName>(
    merge(
      omit(
        props,
        "resetOnEscape",
        "typeahead",
        "tabindex",
        "onClose",
        "onKeyDownCapture",
      ),
      {
        get store() {
          return source();
        },
      },
    ),
  );

  const typeahead = useCompositeTypeahead<TagName>(
    merge(list, {
      get store() {
        return source();
      },
      get typeahead() {
        return props.typeahead ?? !input();
      },
      get onKeyDownCapture() {
        return props.onKeyDownCapture;
      },
    }),
  );

  return usePopover<TagName>(
    merge(typeahead, {
      get store() {
        return source();
      },
      get alwaysVisible() {
        return props.alwaysVisible;
      },
      get backdrop() {
        return props.backdrop ?? false;
      },
      get autoFocusOnShow() {
        return props.autoFocusOnShow ?? !!select();
      },
      get initialFocus() {
        return props.initialFocus !== undefined
          ? props.initialFocus
          : select()
            ? input() || getSelectInitialFocusRef(source())
            : undefined;
      },
      get finalFocus() {
        return props.finalFocus !== undefined
          ? props.finalFocus
          : select() || composite();
      },
      get preserveTabOrderAnchor() {
        return props.preserveTabOrderAnchor ?? null;
      },
      get unstable_treeSnapshotKey() {
        return snapshot();
      },
      hideOnEscape,
      onClose,
      getPersistentElements() {
        const elements = props.getPersistentElements?.() || [];
        if (!props.modal) {
          return elements;
        }

        const store = source();
        const {
          compositeElement,
          contentElement,
          inputElement,
          selectElement,
        } = store.getState();

        const controls = [compositeElement, inputElement, selectElement];
        const persistentElement =
          selectElement || inputElement || compositeElement;
        if (!persistentElement) {
          return elements;
        }

        const persistentElements = new Set(elements);

        // Elements inside the popup are already part of the modal context.
        // Passing them along would make the popup an ancestor of one of its own
        // persistent elements, which the dialog reads as a nested dialog and
        // stops dismissing on Escape.
        const addPersistentElement = (element: HTMLElement | null) => {
          if (!element) return;
          if (contentElement?.contains(element)) return;
          persistentElements.add(element);
        };

        controls.forEach(addPersistentElement);
        const doc = getDocument(persistentElement);
        const selectors = new Set<string>();
        for (const element of [contentElement, ...controls]) {
          if (!element?.id) continue;
          selectors.add(`[aria-controls~="${element.id}"]`);
        }
        if (!selectors.size) {
          return [...persistentElements];
        }

        const selector = [...selectors].join(",");
        const controlElements = doc.querySelectorAll<HTMLElement>(selector);
        controlElements.forEach(addPersistentElement);
        return [...persistentElements];
      },

      autoFocusOnHide(element: HTMLElement | null) {
        if (isFalsyBooleanCallback(props.autoFocusOnHide, element))
          return false;
        if (!hiddenByClickOutside) return true;

        hiddenByClickOutside = false;
        return false;
      },
      hideOnInteractOutside(event: Event) {
        const state = source().getState();
        if (
          isController(
            event.target,
            state.contentElement?.id,
            state.compositeElement?.id,
          )
        )
          return false;
        if (isFalsyBooleanCallback(props.hideOnInteractOutside, event))
          return false;

        hiddenByClickOutside = event.type === "click";
        return true;
      },
    }),
  );
}

const PopoverImpl = createDialogComponent(
  (props: ComboboxPopoverProps) =>
    createInstance(TagName, useComboboxPopover(props)),
  useComboboxProviderContext,
);

/** Renders a positioned combobox list with dismissal and focus management. */
export function ComboboxPopover<T extends ValidComponent = TagName>(
  props: ComboboxPopoverProps<T>,
) {
  return <PopoverImpl {...(props as ComboboxPopoverProps)} />;
}
export interface ComboboxPopoverOptions<T extends ValidComponent = TagName>
  extends ComboboxListOptions<T>, Omit<PopoverOptions<T>, "store"> {
  typeahead?: CompositeTypeaheadOptions<T>["typeahead"];
  onKeyDownCapture?: CompositeTypeaheadOptions<T>["onKeyDownCapture"];
  resetOnEscape?: BooleanOrCallback<KeyboardEvent>;
}
export type ComboboxPopoverProps<T extends ValidComponent = TagName> = Props<
  T,
  ComboboxPopoverOptions<T>
>;
