import {
  callEvent,
  createInstance,
  createMergedRef,
} from "@ariakit/solid-utils";
import type { Options, Props } from "@ariakit/solid-utils";
import {
  isTextField,
  isSelfTarget,
  invariant,
  normalizeString,
} from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import {
  createMemo,
  createRenderEffect,
  createSignal,
  merge,
  omit,
} from "solid-js";
import { useCompositeScopedContext } from "./composite-context.tsx";
import type { CompositeStore, CompositeStoreItem } from "./composite-store.ts";
import { flipItems } from "./utils.ts";

const TagName = "div";
type TagName = typeof TagName;
type HTMLType = HTMLElementTagNameMap[TagName];

interface TypeaheadState {
  chars: string;
  cleanupTimeout: number;
}

const typeaheadStates = new WeakMap<CompositeStore, TypeaheadState>();

function getTypeaheadState(store: CompositeStore) {
  let typeaheadState = typeaheadStates.get(store);
  if (!typeaheadState) {
    typeaheadState = { chars: "", cleanupTimeout: 0 };
    typeaheadStates.set(store, typeaheadState);
  }

  return typeaheadState;
}

function clearChars(typeaheadState: TypeaheadState) {
  typeaheadState.chars = "";
}

function isValidTypeaheadEvent(
  event: KeyboardEvent,
  typeaheadState: TypeaheadState,
) {
  const target = event.target as HTMLElement | null;
  if (target && isTextField(target)) return false;

  // If the spacebar is pressed, we'll only consider it a valid typeahead event
  // if there were already other characters typed.
  if (event.key === " " && typeaheadState.chars.length) return true;

  return (
    event.key.length === 1 &&
    !event.ctrlKey &&
    !event.altKey &&
    !event.metaKey &&
    /^[\p{Letter}\p{Number}]$/u.test(event.key)
  );
}

function isSelfTargetOrItem(event: KeyboardEvent, items: CompositeStoreItem[]) {
  if (isSelfTarget(event)) return true;
  const target = event.target as HTMLElement | null;
  if (!target) return false;

  const isItem = items.some((item) => item.element === target);
  return isItem;
}

function getEnabledItems(items: CompositeStoreItem[]) {
  return items.filter((item) => !item.disabled);
}

function itemTextStartsWith(item: CompositeStoreItem, text: string) {
  const itemText =
    item.typeaheadText ??
    (item.element?.textContent ||
      item.children ||
      // The composite item object itself doesn't include a value property, but
      // other components like Select do. Since CompositeTypeahead is a generic
      // component that can be used with those as well, we also consider the
      // value property as a fallback for the typeahead text content.
      ("value" in item && (item.value as string | undefined)));
  if (!itemText) return false;

  return normalizeString(itemText)
    .trim()
    .toLowerCase()
    .startsWith(text.toLowerCase());
}

interface GetSameInitialItemsParams {
  activeId?: string | null;
  char: string;
  items: CompositeStoreItem[];
  typeaheadState: TypeaheadState;
}

function getSameInitialItems({
  activeId,
  char,
  items,
  typeaheadState,
}: GetSameInitialItemsParams) {
  if (!activeId) {
    return items;
  }

  const activeItem = items.find((item) => item.id === activeId);
  if (!activeItem) {
    return items;
  }
  if (!itemTextStartsWith(activeItem, char)) {
    return items;
  }

  const { chars } = typeaheadState;
  // Keep a matching multi-character query; otherwise repeated initials cycle by
  // collapsing "oo" to "o" and rotating earlier matches after the active item.
  if (chars !== char && itemTextStartsWith(activeItem, chars)) {
    return items;
  }
  typeaheadState.chars = char;

  return flipItems(
    items.filter((item) => itemTextStartsWith(item, char)),
    activeId,
  ).filter((item) => item.id !== activeId);
}

export function useCompositeTypeahead<T extends ValidComponent = TagName>(
  props?: CompositeTypeaheadProps<T>,
): Props<T>;
export function useCompositeTypeahead(props: CompositeTypeaheadProps = {}) {
  const context = useCompositeScopedContext();
  const store = createMemo(() => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "CompositeTypeahead must be wrapped in a Composite component.",
    );

    return store;
  });

  // We have to listen to the event in the capture phase because the event might
  // be handled by a child component. For example, the space key may trigger a
  // click event on a child component. We need to prevent this behavior if the
  // character is a valid typeahead key.
  const onKeyDownCapture = (event: KeyboardEvent) => {
    callEvent(
      props.onKeyDownCapture,
      event as Parameters<JSX.EventHandler<HTMLType, KeyboardEvent>>[0],
    );
    if (event.defaultPrevented) return;
    if (props.typeahead === false) return;

    const composite = store();
    const typeaheadState = getTypeaheadState(composite);
    if (!isValidTypeaheadEvent(event, typeaheadState)) {
      return clearChars(typeaheadState);
    }

    const { renderedItems, items, activeId } = composite.getState();
    // We typically want to use the rendered items, as they're already sorted.
    // However, the composite list might be unmounted or virtualized, in which
    // case we'll use the original items.
    let enabledItems = getEnabledItems(
      items.length > renderedItems.length ? items : renderedItems,
    );
    if (!isSelfTargetOrItem(event, enabledItems)) {
      return clearChars(typeaheadState);
    }
    event.preventDefault();

    // Restart the 500ms window so consecutive keys form one search.
    window.clearTimeout(typeaheadState.cleanupTimeout);
    typeaheadState.cleanupTimeout = window.setTimeout(() => {
      clearChars(typeaheadState);
    }, 500);

    const char = event.key.toLowerCase();
    typeaheadState.chars += char;
    enabledItems = getSameInitialItems({
      activeId,
      char,
      items: enabledItems,
      typeaheadState,
    });

    const item = enabledItems.find((item) =>
      itemTextStartsWith(item, typeaheadState.chars),
    );
    if (item) {
      composite.move(item.id);
    } else {
      clearChars(typeaheadState);
    }
  };

  const [element, setElement] = createSignal<HTMLType>();
  const ref = createMergedRef(props, setElement);

  createRenderEffect(element, (node) => {
    if (!node) return;
    node.addEventListener("keydown", onKeyDownCapture, true);
    return () => node.removeEventListener("keydown", onKeyDownCapture, true);
  });

  return merge(omit(props, "store", "onKeyDownCapture", "typeahead"), {
    get ref() {
      return ref();
    },
  });
}

/**
 * Moves focus to enabled items matching the characters typed in the composite.
 */
export function CompositeTypeahead<T extends ValidComponent = TagName>(
  props: CompositeTypeaheadProps<T>,
) {
  return createInstance(
    TagName,
    useCompositeTypeahead(props as CompositeTypeaheadProps),
  );
}

export interface CompositeTypeaheadOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {
  store?: CompositeStore;
  onKeyDownCapture?: JSX.EventHandlerUnion<HTMLType, KeyboardEvent>;
  /** Enable printable character search. Defaults to true. */
  typeahead?: boolean;
}

export type CompositeTypeaheadProps<T extends ValidComponent = TagName> = Props<
  T,
  CompositeTypeaheadOptions<T>
>;
