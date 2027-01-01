import { useStoreState } from "@ariakit/solid-store";
import {
  createInstance,
  callEvent,
  createMergedRef,
} from "@ariakit/solid-utils";
import type { Props, WrapInstance } from "@ariakit/solid-utils";
import { sync } from "@ariakit/store";
import {
  disabledFromProps,
  getPopupRole,
  getScrollingElement,
  getTextboxSelection,
  setSelectionRange,
  isFocusEventOutside,
  queueBeforeEvent,
  hasFocus,
  isInputEvent,
  isFalsyBooleanCallback,
  normalizeString,
} from "@ariakit/utils";
import type { BooleanOrCallback, StringWithValue } from "@ariakit/utils";
import { isServer } from "@solidjs/web";
import type { JSX, ValidComponent } from "@solidjs/web";
import {
  createEffect,
  createRenderEffect,
  createMemo,
  createSignal,
  createUniqueId,
  For,
  merge,
  omit,
  onCleanup,
  untrack,
} from "solid-js";
import { useComposite } from "../composite/composite.tsx";
import type { CompositeOptions } from "../composite/composite.tsx";
import { getTreeActiveElement } from "../composite/utils.ts";
import {
  getScrollItemIntoView,
  useAttribute,
  useComboboxElement,
} from "./__utils.ts";
import {
  useComboboxProviderContext,
  useComboboxScopedContext,
  useComboboxStoreSource,
} from "./combobox-context.tsx";
import type { ComboboxStoreState } from "./combobox-store.ts";
import type { ComboboxStore } from "./combobox-store.ts";
const TagName = "input";
type TagName = typeof TagName;
type Completion = "none" | "list" | "inline" | "both";
type ClickEvent = Parameters<JSX.EventHandler<HTMLInputElement, MouseEvent>>[0];
type ChangeEvent = Parameters<
  JSX.InputEventHandler<HTMLInputElement, InputEvent>
>[0];
type KeyEvent = Parameters<
  JSX.EventHandler<HTMLInputElement, KeyboardEvent>
>[0];
function isFirstItemAutoSelected(
  items: ComboboxStoreState["items"],
  activeValue: ComboboxStoreState["activeValue"],
  autoSelect: ComboboxProps["autoSelect"],
) {
  if (!autoSelect) return false;
  const firstItem = items.find((item) => !item.disabled && item.value);
  return firstItem?.value === activeValue;
}

function hasCompletionString(value?: string, activeValue?: string) {
  if (!activeValue) return false;
  if (value == null) return false;

  const normalizedValue = normalizeString(value);
  const normalizedActiveValue = normalizeString(activeValue);
  if (normalizedValue.length !== value.length) return false;
  if (normalizedActiveValue.length !== activeValue.length) return false;

  return (
    normalizedActiveValue.length > normalizedValue.length &&
    normalizedActiveValue
      .toLowerCase()
      .startsWith(normalizedValue.toLowerCase())
  );
}

function isAriaAutoCompleteValue(value: string): value is Completion {
  return (
    value === "inline" ||
    value === "list" ||
    value === "both" ||
    value === "none"
  );
}

function getDefaultAutoSelectId(items: ComboboxStoreState["items"]) {
  const item = items.find((item) => {
    if (item.disabled) return false;
    // When rendering tabs in a combobox widget, we ignore them and auto select
    // the first item that's not a tab instead.
    return item.element?.getAttribute("role") !== "tab";
  });

  return item?.id;
}

/**
 * Returns props to create a `Combobox` component.
 * @see https://ariakit.com/components/combobox
 * @example
 * ```jsx
 * const store = createComboboxStore();
 * const props = useCombobox({ store });
 * <Role {...props} />
 * <ComboboxPopover store={store}>
 *   <ComboboxItem value="Apple" />
 *   <ComboboxItem value="Banana" />
 *   <ComboboxItem value="Orange" />
 * </ComboboxPopover>
 * ```
 */

export function useCombobox<T extends ValidComponent = TagName>(
  props?: ComboboxProps<T>,
): Props<T>;
export function useCombobox(props: ComboboxProps = {}) {
  const source = useComboboxStoreSource(
    props,
    "Combobox",
    useComboboxProviderContext() ?? useComboboxScopedContext(true),
  );

  const fallback = createUniqueId();
  const [element, setElement] = createSignal<HTMLInputElement | undefined>(
    undefined,
    { ownedWrite: true },
  );

  const ref = createMergedRef<HTMLInputElement>(props, (node) => {
    const previous = untrack(element);
    if (
      previous &&
      previous !== node &&
      getTreeActiveElement(previous) === previous
    ) {
      // A keyed composite provider can replace the input on store changes. Keep
      // keyboard focus unless it moved outside while mounting the node.
      queueMicrotask(() => {
        if (!node.isConnected) return;
        const active = getTreeActiveElement(node);
        if (active === previous || active === node.ownerDocument.body) {
          node.focus({ preventScroll: true });
        }
      });
    }

    setElement(node);
  });

  useComboboxElement(source, "inputElement", element);
  useComboboxElement(
    () => (props.composite === false ? source() : undefined),
    "compositeElement",
    element,
  );

  const open = useStoreState(source, "open");
  const content = useStoreState(source, "contentElement");
  const contentId = useAttribute(content, "id");
  const contentRole = useAttribute(content, "role");
  const placing = useStoreState(source, "unstable_placing");
  const items = useStoreState(source, "renderedItems");
  const text = useStoreState(source, "inputValue");
  const virtual = useStoreState(source, "virtualFocus");

  const active = useStoreState(
    source,
    ["activeId"],
    (state) => state.activeId === null,
  );

  const reset = useStoreState(source, "resetValueOnSelect");
  const autoSelect = () => virtual() && props.autoSelect;
  const complete = () => props.autoComplete ?? "list";
  const inline = () => complete() === "inline" || complete() === "both";
  const [canInline, setCanInline] = createSignal(inline);
  const [revision, refresh] = createSignal(0);
  const deselected = createMemo(() => ({
    store: source(),
    values: new Set<string>(),
  }));
  let composing = false;
  let canAutoSelect = false;
  let compositionFrame: number | undefined;

  const cancelComposition = () => {
    if (compositionFrame != null) {
      cancelAnimationFrame(compositionFrame);
    }
    compositionFrame = undefined;
  };

  onCleanup(cancelComposition);

  createRenderEffect(deselected, ({ store, values }) => {
    return sync(store, ["moves", "selectedValue"], (state, prev) => {
      if (state.moves !== prev.moves) {
        values.clear();
      } else if (Array.isArray(prev.selectedValue)) {
        for (const value of prev.selectedValue) {
          values.add(value);
        }
      }
    });
  });

  const suggestion = useStoreState(
    source,
    ["activeValue", "selectedValue", "moves"],
    (state) => {
      if (!inline()) return;
      if (!canInline()) return;

      const value = state.activeValue;
      if (
        value &&
        Array.isArray(state.selectedValue) &&
        (state.selectedValue.includes(value) || deselected().values.has(value))
      )
        return;

      return value;
    },
  );

  const first = createMemo(() =>
    isFirstItemAutoSelected(items(), suggestion(), autoSelect()),
  );

  const inputValue = createMemo(() => {
    const value = text();
    const next = suggestion();
    if (!next) {
      return value;
    }
    if (!first()) {
      return next;
    }

    return hasCompletionString(value, next)
      ? value + next.slice(value.length)
      : value;
  });

  createRenderEffect(element, (node) => {
    if (!node) return;
    const move = () => setCanInline(true);
    node.addEventListener("combobox-item-move", move);
    return () => node.removeEventListener("combobox-item-move", move);
  });

  // Highlight only the completed suffix. Don't restore a range the user
  // changed.
  createEffect(
    () => {
      revision();
      const node = element(),
        value = text(),
        next = suggestion();
      if (node && next && first() && hasCompletionString(value, next)) {
        return { node, start: value.length, end: next.length };
      }
      return;
    },
    (range) => {
      if (!range) return;
      const { node, start, end } = range;
      let disposed = false;
      let previous: ReturnType<typeof getTextboxSelection> | undefined;

      queueMicrotask(() => {
        if (disposed) return;
        previous = getTextboxSelection(node);
        setSelectionRange(node, start, end);
      });

      return () => {
        disposed = true;
        if (!previous) return;
        if (!hasFocus(node)) return;

        const selection = getTextboxSelection(node);
        if (selection.start === start && selection.end === end) {
          setSelectionRange(node, previous.start, previous.end);
        }
      };
    },
  );

  let autoSelectId: string | null | undefined;
  let moved: { id: string | null; value?: string } | undefined;
  let userScrolled = false;
  let isAutoScrolling: (() => boolean) | undefined;

  createEffect(
    () => open() && content(),
    (node) => {
      if (!node) return;
      const scrolling = getScrollingElement(node);
      if (!scrolling) return;

      const onUserScroll = () => {
        canAutoSelect = false;
        userScrolled = true;
      };

      const onScroll = () => {
        if (!isAutoScrolling?.()) {
          userScrolled = true;
        }

        const { activeId } = source().getState();
        if (activeId !== null && activeId !== autoSelectId) {
          canAutoSelect = false;
        }
      };

      const options = { passive: true, capture: true };
      scrolling.addEventListener("wheel", onUserScroll, options);
      scrolling.addEventListener("touchmove", onUserScroll, options);
      scrolling.addEventListener("scroll", onScroll, options);

      return () => {
        scrolling.removeEventListener("wheel", onUserScroll, true);
        scrolling.removeEventListener("touchmove", onUserScroll, true);
        scrolling.removeEventListener("scroll", onScroll, true);
      };
    },
  );

  createRenderEffect(text, (value) => {
    userScrolled = false;
    if (value && !composing) {
      canAutoSelect = true;
    }
  });

  createRenderEffect(
    () => ({ always: autoSelect() === "always", open: open() }),
    (state) => {
      if (!state.open || state.always) {
        canAutoSelect = state.open;
      }
      if (!state.open) {
        moved = undefined;
      }
    },
  );

  createEffect(
    () => {
      revision();

      return {
        store: source(),
        open: open(),
        placing: placing(),
        value: text(),
        auto: autoSelect(),
        reset: reset(),
        items: items(),
      };
    },
    ({ store, open, placing, value, auto, reset, items }) => {
      if (!open) return;
      if (composing) return;
      if (placing) return;
      if (!canAutoSelect && (!reset || userScrolled)) return;

      const state = store.getState();
      const { compositeElement, activeId, selectElement, selectedValue } =
        state;
      if (
        compositeElement &&
        !hasFocus(compositeElement) &&
        getTreeActiveElement(compositeElement) !== compositeElement
      )
        return;
      if (state.unstable_placing) return;

      const active = store.item(activeId)?.value;
      const selected =
        active != null &&
        (Array.isArray(selectedValue)
          ? selectedValue.includes(active)
          : selectedValue === active);

      // The select already presents its current value on open. An additional
      // reset scroll here would race the input's initial focus handler.
      if (selectElement && !value && selected) return;
      if (auto && canAutoSelect) {
        const requested = untrack(() => props.getAutoSelectId?.(items));
        autoSelectId =
          requested !== undefined
            ? requested
            : (getDefaultAutoSelectId(items) ?? store.first());

        const id = autoSelectId ?? null;
        const value = store.item(id)?.value;
        if (id !== activeId || moved?.id !== id || moved.value !== value) {
          moved = { id, value };
          store.move(id);
        } else {
          store.setState("activeValue", value);
        }

        return;
      }

      const item = store.item(activeId || store.first())?.element;
      if (!item) return;

      item.scrollIntoView({ block: "nearest", inline: "nearest" });
      const scroller = getScrollingElement(item);
      const top = scroller?.scrollTop,
        left = scroller?.scrollLeft;
      isAutoScrolling = () =>
        store.getState().moves !== state.moves ||
        (scroller?.scrollTop === top && scroller?.scrollLeft === left);

      const frame = requestAnimationFrame(() => {
        isAutoScrolling = undefined;
      });

      return () => {
        cancelAnimationFrame(frame);
        isAutoScrolling = undefined;
      };
    },
  );

  createRenderEffect(
    () => inline() && { node: element(), popup: content(), store: source() },
    (targets) => {
      if (!targets) return;
      if (!targets.node) return;

      const { node, popup, store } = targets;

      const blur = (event: FocusEvent) => {
        if (
          isFocusEventOutside(event, node) &&
          (!popup || isFocusEventOutside(event, popup))
        ) {
          store.setInputValue(inputValue());
        }
      };

      node.addEventListener("focusout", blur);
      popup?.addEventListener("focusout", blur);

      return () => {
        node.removeEventListener("focusout", blur);
        popup?.removeEventListener("focusout", blur);
      };
    },
  );

  const canShow = (node: HTMLInputElement) =>
    node.value.length >= (props.showMinLength ?? 0);

  const onInput: JSX.InputEventHandler<HTMLInputElement, InputEvent> = (
    event,
  ) => {
    callEvent(props.onInput, event);
    if (event.defaultPrevented) return;

    const store = source();
    const node = event.currentTarget;
    const { value, selectionStart, selectionEnd } = node;
    canAutoSelect = true;
    if (isInputEvent(event)) {
      if (event.isComposing) {
        canAutoSelect = false;
        composing = true;
      }
      if (inline()) {
        setCanInline(
          (event.inputType === "insertText" ||
            event.inputType === "insertCompositionText") &&
            selectionStart === value.length,
        );
      }
    }
    if (!isFalsyBooleanCallback(props.setValueOnChange ?? !store.tag, event)) {
      const same = store.getState().inputValue === value;
      store.setInputValue(value);

      queueMicrotask(() => {
        if (!node.isConnected) return;
        const expected = props.value ?? inputValue();
        if (typeof expected === "string" && node.value !== expected) {
          node.value = expected;
        }
        setSelectionRange(node, selectionStart, selectionEnd);
      });

      if (inline() && autoSelect() && same) {
        refresh((n) => n + 1);
      }
    }
    if (!isFalsyBooleanCallback(props.showOnChange ?? canShow(node), event)) {
      store.show();
    }
    if (!autoSelect() || !canAutoSelect) {
      store.setActiveId(null);
    }
  };

  const onCompositionStart: JSX.EventHandler<
    HTMLInputElement,
    CompositionEvent
  > = (event) => {
    cancelComposition();
    canAutoSelect = false;
    composing = true;
    callEvent(props.onCompositionStart, event);
  };

  const onCompositionEnd: JSX.EventHandler<
    HTMLInputElement,
    CompositionEvent
  > = (event) => {
    canAutoSelect = true;
    composing = false;
    callEvent(props.onCompositionEnd, event);
    if (event.defaultPrevented) return;
    if (!autoSelect()) return;

    cancelComposition();
    compositionFrame = requestAnimationFrame(() => {
      compositionFrame = undefined;
      if (!composing) {
        refresh((n) => n + 1);
      }
    });
  };

  const onMouseDown: JSX.EventHandler<HTMLInputElement, MouseEvent> = (
    event,
  ) => {
    callEvent(props.onMouseDown, event);
    if (event.defaultPrevented) return;
    if (event.button) return;
    if (event.ctrlKey) return;

    const store = source();
    if (
      !isFalsyBooleanCallback(
        props.blurActiveItemOnClick ??
          store.getState().compositeElementInFocusOrder,
        event,
      )
    ) {
      store.setActiveId(null);
    }
    if (!isFalsyBooleanCallback(props.setValueOnClick, event)) {
      store.setInputValue(inputValue());
    }
    if (
      !isFalsyBooleanCallback(
        props.showOnClick ??
          props.showOnMouseDown ??
          canShow(event.currentTarget),
        event,
      )
    ) {
      queueBeforeEvent(event.currentTarget, "mouseup", store.show);
    }
  };

  const onKeyDownCapture: JSX.EventHandler<HTMLElement, KeyboardEvent> = (
    event,
  ) => {
    if (!event.repeat && event.key !== "Enter") {
      canAutoSelect = false;
    }
    callEvent(props.onKeyDownCapture, event);
  };

  const onKeyDown: JSX.EventHandler<HTMLInputElement, KeyboardEvent> = (
    event,
  ) => {
    callEvent(props.onKeyDown, event);
    if (!event.repeat) {
      canAutoSelect = false;
    }
    if (event.defaultPrevented) return;
    if (event.isComposing) return;

    const store = source();
    if (store.getState().open) {
      if (event.key === "Enter") {
        event.preventDefault();
      }
      return;
    }
    if (event.ctrlKey) return;
    if (event.altKey) return;
    if (event.shiftKey) return;
    if (event.metaKey) return;
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    if (
      isFalsyBooleanCallback(
        props.showOnKeyPress ??
          props.showOnKeyDown ??
          canShow(event.currentTarget),
        event,
      )
    )
      return;

    event.preventDefault();
    store.show();
  };

  const onBlur: JSX.FocusEventHandler<HTMLInputElement, FocusEvent> = (
    event,
  ) => {
    canAutoSelect = false;
    callEvent(props.onBlur, event);
  };

  const selected = useStoreState(source, ["selectedValue"], (state) =>
    props.name && Array.isArray(state.selectedValue)
      ? state.selectedValue
      : undefined,
  );

  const composite = useStoreState(source, "compositeElement");
  // A linked store change replaces the scoped provider. Solid can attach the
  // new input before releasing the previous provider's children.
  let instance: object | undefined;

  const wrapInstance: WrapInstance = (render) => {
    const token = {};
    instance = token;
    if (!isServer) {
      onCleanup(() => {
        if (instance === token) {
          setElement(undefined);
        }
      });
    }

    return (
      <>
        {props.wrapInstance ? props.wrapInstance(render) : render()}
        <For
          each={
            props.composite === false || composite() ? selected() : undefined
          }
        >
          {(value) => (
            <input
              type="hidden"
              name={props.name}
              form={props.form}
              disabled={disabledFromProps(props)}
              value={value}
            />
          )}
        </For>
      </>
    );
  };

  const rest = omit(
    props,
    "autoSelect",
    "getAutoSelectId",
    "setValueOnChange",
    "showMinLength",
    "showOnChange",
    "showOnMouseDown",
    "showOnClick",
    "showOnKeyDown",
    "showOnKeyPress",
    "blurActiveItemOnClick",
    "setValueOnClick",
    "autoComplete",
  );

  return useComposite<TagName>(
    merge(rest, {
      get store() {
        return source();
      },
      get role() {
        return props.role ?? ("combobox" as const);
      },
      get focusable() {
        return props.focusable ?? true;
      },
      get autocomplete() {
        return props.autocomplete ?? ("off" as const);
      },
      get "aria-autocomplete"() {
        const value = complete();

        return (
          props["aria-autocomplete"] ??
          (isAriaAutoCompleteValue(value) ? value : undefined)
        );
      },
      get "aria-haspopup"() {
        contentRole();
        const popup = getPopupRole(content());

        return (
          props["aria-haspopup"] ??
          (typeof popup === "string" ? popup : "listbox")
        );
      },
      get "aria-expanded"() {
        return (
          props["aria-expanded"] ??
          (open() ? ("true" as const) : ("false" as const))
        );
      },
      get "aria-controls"() {
        return props["aria-controls"] ?? contentId();
      },
      get "data-active-item"() {
        return props["data-active-item"] ?? (active() ? "true" : undefined);
      },
      get id() {
        return props.id || fallback;
      },
      get ref() {
        return ref();
      },
      get value() {
        return props.value ?? inputValue();
      },
      get name() {
        return selected() ? undefined : props.name;
      },
      get unstable_scrollIntoView() {
        return props.unstable_scrollIntoView ?? getScrollItemIntoView(source());
      },
      moveOnKeyPress(event: KeyboardEvent & { currentTarget: HTMLElement }) {
        if (isFalsyBooleanCallback(props.moveOnKeyPress, event)) return false;
        if (inline()) {
          setCanInline(true);
        }
        return true;
      },
      onInput,
      onCompositionStart,
      onCompositionEnd,
      onMouseDown,
      onKeyDownCapture,
      onKeyDown,
      onBlur,
      wrapInstance,
    }),
  );
}

/** Renders an editable combobox with list or inline autocomplete. */
export function Combobox<T extends ValidComponent = TagName>(
  props: ComboboxProps<T>,
) {
  return createInstance(TagName, useCombobox(props as ComboboxProps));
}

export interface ComboboxOptions<
  T extends ValidComponent = TagName,
> extends CompositeOptions<T> {
  store?: ComboboxStore;
  autoSelect?: boolean | "always";
  getAutoSelectId?: (
    items: ComboboxStoreState["renderedItems"],
  ) => string | null | undefined;
  autoComplete?: StringWithValue<Completion>;
  blurActiveItemOnClick?: BooleanOrCallback<ClickEvent>;
  showMinLength?: number;
  showOnChange?: BooleanOrCallback<ChangeEvent>;
  /** @deprecated Use showOnClick instead. */
  showOnMouseDown?: BooleanOrCallback<ClickEvent>;
  showOnClick?: BooleanOrCallback<ClickEvent>;
  /** @deprecated Use showOnKeyPress instead. */
  showOnKeyDown?: BooleanOrCallback<KeyEvent>;
  showOnKeyPress?: BooleanOrCallback<KeyEvent>;
  setValueOnChange?: BooleanOrCallback<ChangeEvent>;
  setValueOnClick?: BooleanOrCallback<ClickEvent>;
}
export type ComboboxProps<T extends ValidComponent = TagName> = Props<
  T,
  ComboboxOptions<T>
>;
