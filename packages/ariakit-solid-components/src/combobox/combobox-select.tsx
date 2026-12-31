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
  fireBlurEvent,
  getPopupRole,
  isFalsyBooleanCallback,
  queueBeforeEvent,
  toArray,
  isSelfTarget,
} from "@ariakit/utils";
import type { BooleanOrCallback } from "@ariakit/utils";
import { isServer } from "@solidjs/web";
import type { JSX, ValidComponent } from "@solidjs/web";
import {
  createEffect,
  createMemo,
  createRenderEffect,
  createSignal,
  For,
  merge,
  omit,
  onCleanup,
  Show,
} from "solid-js";
import { fireProxiedKeyboardEvent } from "../composite/__keyboard-event-proxy.ts";
import { useCompositeTypeahead } from "../composite/composite-typeahead.tsx";
import type { CompositeTypeaheadOptions } from "../composite/composite-typeahead.tsx";
import {
  getTreeActiveElement,
  ownsFocus,
  usePresentItem,
  silentlyFocused,
} from "../composite/utils.ts";
import { getBasePlacement } from "../popover/__utils.ts";
import { usePopoverDisclosure } from "../popover/popover-disclosure.tsx";
import type { PopoverDisclosureOptions } from "../popover/popover-disclosure.tsx";
import { getVisuallyHiddenStyle } from "../visually-hidden/visually-hidden.tsx";
import {
  getScrollItemIntoView,
  useAttribute,
  useComboboxElement,
  useTrackComboboxSelectPresentation,
} from "./__utils.ts";
import {
  ComboboxScopedContextProvider,
  useComboboxProviderContext,
  useComboboxStoreSource,
} from "./combobox-context.tsx";
import { ComboboxSelectArrow } from "./combobox-select-arrow.tsx";
import { ComboboxSelectedValue } from "./combobox-selected-value.tsx";
import type { ComboboxStoreSelectedValue } from "./combobox-store.ts";
import type { ComboboxStore } from "./combobox-store.ts";
const TagName = "button";
type TagName = typeof TagName;
type KeyHandler = JSX.EventHandler<HTMLButtonElement, KeyboardEvent>;

// Closed navigation skips actions without a value, even across loop boundaries.
function nextWithValue(store: ComboboxStore, next: ComboboxStore["next"]) {
  const visited = new Set<string>();
  let id = next();
  while (id && !visited.has(id)) {
    const item = store.item(id);
    if (!item) return;

    if (item.value != null) {
      return id;
    }
    visited.add(id);
    id = next({ activeId: id });
  }
  return;
}

function NativeSelect(props: {
  options: ComboboxSelectProps;
  store: ComboboxStore;
  value: ComboboxStoreSelectedValue;
  labelId?: string;
  onChange: (value: ComboboxStoreSelectedValue) => void;
}) {
  const items = useStoreState(() => props.store, "items");
  const selected = createMemo(() => new Set(toArray(props.value).map(String)));
  const values = createMemo(() => {
    // Retain selected values even when the popup is unmounted or virtualized.
    const values = new Set(items().flatMap((item) => item.value ?? []));
    const missing = [...selected()].filter((value) => !values.has(value));
    return [...missing, ...values];
  });

  const [element, setElement] = createSignal<HTMLSelectElement>();
  const [changed, invalidate] = createSignal(undefined, { equals: false });

  // A native form reset should restore the current value. Reconcile selected
  // options as well when a controlled owner declines an autofill request.
  createRenderEffect(
    () => {
      changed();
      values();
      return { node: element(), selected: selected() };
    },
    ({ node, selected }) => {
      if (!node) return;
      for (const option of node.options) {
        const active = selected.has(option.value);
        if (option.defaultSelected !== active) {
          option.defaultSelected = active;
        }
        if (option.selected !== active) {
          option.selected = active;
        }
      }
    },
  );

  const options = props.options;

  return (
    <select
      ref={setElement}
      style={getVisuallyHiddenStyle()}
      tabindex={-1}
      aria-hidden="true"
      aria-label={options["aria-label"]}
      aria-labelledby={
        options["aria-label"] != null
          ? undefined
          : options["aria-labelledby"] || props.labelId
      }
      name={options.name}
      form={options.form}
      required={options.required}
      disabled={disabledFromProps(options)}
      multiple={Array.isArray(props.value)}
      onFocus={() => props.store.getState().selectElement?.focus()}
      onChange={(event) => {
        const node = event.currentTarget;
        invalidate(undefined);
        props.onChange(
          node.multiple
            ? Array.from(node.selectedOptions, (option) => option.value)
            : node.value,
        );
      }}
    >
      <For each={values()}>
        {(value) => (
          <option value={value} selected={selected().has(value)}>
            {value}
          </option>
        )}
      </For>
    </select>
  );
}

export function useComboboxSelect<T extends ValidComponent = TagName>(
  props?: ComboboxSelectProps<T>,
): Props<T>;
export function useComboboxSelect(props: ComboboxSelectProps = {}) {
  const store = useComboboxStoreSource(
    props,
    "ComboboxSelect",
    useComboboxProviderContext(),
  );

  useTrackComboboxSelectPresentation(store);
  const [element, setElement] = createSignal<HTMLButtonElement | undefined>(
    undefined,
    { ownedWrite: true },
  );
  const ref = createMergedRef(props, setElement);
  useComboboxElement(store, "selectElement", element);

  const value = useStoreState(store, "selectedValue");
  const open = useStoreState(store, "open");
  const content = useStoreState(store, "contentElement");
  const role = useAttribute(content, "role");
  const labelId = useAttribute(
    useStoreState(store, "selectLabelElement"),
    "id",
  );

  const active = useStoreState(
    store,
    ["inputElement", "activeId", "mounted", "virtualFocus", "items"],
    (state) => {
      if (state.inputElement) return;
      if (!state.mounted) return;
      if (!state.virtualFocus) return;
      return store().item(state.activeId)?.id;
    },
  );

  const onKeyDown: KeyHandler = (event) => {
    callEvent(props.onKeyDown, event);
    if (event.defaultPrevented) return;

    const select = store();
    const { orientation, items, activeId, placement } = select.getState();
    const grid = !!items.find((item) => !item.disabled && item.value != null)
      ?.rowId;
    const vertical = grid || orientation !== "horizontal";
    const horizontal = grid || orientation !== "vertical";
    const moves = {
      ArrowUp: vertical && select.up,
      ArrowRight: horizontal && select.next,
      ArrowDown: vertical && select.down,
      ArrowLeft: horizontal && select.previous,
    };
    const next = moves[event.key as keyof typeof moves];
    if (select.getState().open) {
      if (select.getState().inputElement) return;
      if (select.item(activeId)?.element) return;

      const id = next
        ? next()
        : event.key === "Home" || event.key === "PageUp"
          ? select.first()
          : event.key === "End" || event.key === "PageDown"
            ? select.last()
            : undefined;
      if (id !== undefined) {
        event.preventDefault();
        select.move(id);
      }

      return;
    }
    if (next && !isFalsyBooleanCallback(props.moveOnKeyDown, event)) {
      event.preventDefault();
      select.move(nextWithValue(select, next));
    }

    const dir = getBasePlacement(placement);
    const show = {
      ArrowUp: dir === "top" || dir === "bottom",
      ArrowDown: dir === "top" || dir === "bottom",
      ArrowLeft: dir === "left",
      ArrowRight: dir === "right",
    };
    if (
      show[event.key as keyof typeof show] &&
      !isFalsyBooleanCallback(props.showOnKeyDown, event)
    ) {
      event.preventDefault();
      select.move(activeId);
      // Open after the key event bubbles so the page doesn't scroll.
      queueBeforeEvent(event.currentTarget, "keyup", select.show);
    }
  };

  // Closed key presses belong to the trigger. Once open, proxy keyboard events
  // to the active option, leaving text and activation to a mounted input.
  const present = usePresentItem(store);
  const presentOpening = usePresentItem(store);

  createRenderEffect(store, (current) =>
    sync(current, ["open", "moves"], (state, prev) => {
      if (!state.open) return;
      if (state.moves !== prev.moves) return;

      const { selectElement } = current.getState();
      if (!selectElement) return;
      if (getTreeActiveElement(selectElement) !== selectElement) return;

      return presentOpening({
        markedOnly: true,
        requireFocus: true,
        focusOwner: selectElement,
        scrollIntoView: getScrollItemIntoView(current),
      });
    }),
  );

  const moves = useStoreState(store, "moves");
  const input = useStoreState(store, "inputElement");

  createEffect(
    () => ({ store: store(), count: moves(), input: input() }),
    ({ store, count, input }) => {
      if (input) return;
      if (!count) return;

      const { activeId, selectElement } = store.getState();
      if (!selectElement) return;
      if (activeId == null) return;

      return present({
        id: activeId,
        focus: true,
        requireFocus: ownsFocus(store),
        scrollIntoView: getScrollItemIntoView(store),
      });
    },
  );

  const proxy = (event: KeyboardEvent) => {
    if (event.defaultPrevented) return;
    if (event.cancelBubble) return;
    if (event.isComposing) return;
    if (!isSelfTarget(event)) return;

    const current = store();
    const { open, selectElement, inputElement, activeId } = current.getState();
    if (!open) return;
    if (!selectElement) return;
    if (getTreeActiveElement(selectElement) !== selectElement) return;
    if (
      ["Process", "Unidentified", "Shift", "Control", "Alt", "Meta"].includes(
        event.key,
      )
    )
      return;
    if (
      inputElement &&
      ![
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "Home",
        "End",
        "PageUp",
        "PageDown",
      ].includes(event.key)
    )
      return;

    const item = current.item(activeId)?.element;
    if (!item) return;

    if (!item.hasAttribute("data-focus")) {
      item.focus({ preventScroll: true });
    }
    if (!fireProxiedKeyboardEvent(item, event)) {
      event.preventDefault();
    }
  };

  const [focused, setFocused] = createSignal(false);

  const wrapInstance: WrapInstance = (render) => {
    if (!isServer) {
      onCleanup(() => setElement(undefined));
    }

    return (
      <ComboboxScopedContextProvider value={store()}>
        <Show when={!!props.name}>
          <NativeSelect
            options={props}
            store={store()}
            value={value()}
            labelId={labelId()}
            onChange={(next) => {
              setAutofilled(next);
              store().setSelectedValue(next);
            }}
          />
        </Show>
        {props.wrapInstance ? props.wrapInstance(render) : render()}
      </ComboboxScopedContextProvider>
    );
  };

  const [autofilled, setAutofilled] = createSignal<
    ComboboxStoreSelectedValue | undefined
  >(undefined, { ownedWrite: true });

  createRenderEffect(value, (next) => {
    if (isServer) return;
    setAutofilled((previous) => (previous === next ? previous : undefined));
  });

  const rest = omit(
    props,
    "name",
    "form",
    "required",
    "showOnKeyDown",
    "moveOnKeyDown",
    "typeahead",
    "onKeyDownCapture",
  );

  const disclosure = usePopoverDisclosure<TagName>(
    merge(rest, {
      get store() {
        return store();
      },
      get ref() {
        return ref();
      },
      get role() {
        return props.role ?? ("combobox" as const);
      },
      get focusable() {
        return props.focusable ?? true;
      },
      get "aria-autocomplete"() {
        return props["aria-autocomplete"] ?? ("none" as const);
      },
      get "aria-labelledby"() {
        return (
          props["aria-labelledby"] ??
          (props["aria-label"] == null ? labelId() : undefined)
        );
      },
      get "aria-haspopup"() {
        role();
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
      get "aria-activedescendant"() {
        return props["aria-activedescendant"] ?? active();
      },
      get "data-autofill"() {
        return (
          props["data-autofill"] ??
          (autofilled() === value() ? "true" : undefined)
        );
      },
      get "data-name"() {
        return props["data-name"] ?? props.name;
      },
      get children() {
        return (
          props.children ?? (
            <>
              <ComboboxSelectedValue />
              <ComboboxSelectArrow />
            </>
          )
        );
      },
      onKeyDown,
      wrapInstance,
    }),
  );

  const typeahead = useCompositeTypeahead<TagName>(
    merge(disclosure, {
      get store() {
        return store();
      },
      get typeahead() {
        return props.typeahead;
      },
      get onKeyDownCapture() {
        return props.onKeyDownCapture;
      },
    }),
  );

  let blurTarget: EventTarget | null = null;

  createRenderEffect(element, (node) => {
    if (!node) return;

    const focus = () => {
      blurTarget = null;
      setFocused(true);
      if (silentlyFocused(node)) return;

      const current = store();
      if (current.getState().inputElement) return;

      if (!current.getState().virtualFocus) {
        current.setActiveId(null);
        return;
      }

      queueMicrotask(() => {
        if (getTreeActiveElement(node) !== node) return;
        if (current !== store()) return;
        present({
          focus: true,
          markedOnly: true,
          requireFocus: true,
          scrollIntoView: getScrollItemIntoView(current),
        });
      });
    };

    const blur = (event: FocusEvent) => {
      // During a native focusout the document may still report body as the
      // active element. Keep the actual destination for the option's blur.
      blurTarget = event.relatedTarget;
      setFocused(false);
    };

    node.addEventListener("focusin", focus, true);
    node.addEventListener("focusout", blur, true);
    node.addEventListener("keydown", proxy, true);
    node.addEventListener("keyup", proxy, true);

    return () => {
      node.removeEventListener("focusin", focus, true);
      node.removeEventListener("focusout", blur, true);
      node.removeEventListener("keydown", proxy, true);
      node.removeEventListener("keyup", proxy, true);
    };
  });

  // The option hands DOM focus back to the trigger without blurring. Finish
  // that blur when virtual focus moves to another option or leaves the select.
  let previous: HTMLElement | undefined;

  createRenderEffect(
    () => (focused() ? store().item(active())?.element : undefined),
    (node) => {
      const last = previous;
      previous = node ?? undefined;
      if (last && last !== node) {
        const relatedTarget = node ?? blurTarget ?? getTreeActiveElement(last);
        if (relatedTarget !== last) {
          fireBlurEvent(last, { relatedTarget });
        }
      }
      if (!node) return;

      node.setAttribute("data-focus", "true");
      return () => node.removeAttribute("data-focus");
    },
  );

  return typeahead;
}

/**
 * Renders a select trigger with typeahead, keyboard navigation and native form
 * support.
 */
export function ComboboxSelect<T extends ValidComponent = TagName>(
  props: ComboboxSelectProps<T>,
) {
  return createInstance(
    TagName,
    useComboboxSelect(props as ComboboxSelectProps),
  );
}

export interface ComboboxSelectOptions<T extends ValidComponent = TagName>
  extends
    PopoverDisclosureOptions<T>,
    Omit<CompositeTypeaheadOptions<T>, "store"> {
  store?: ComboboxStore;
  name?: string;
  form?: string;
  required?: boolean;
  showOnKeyDown?: BooleanOrCallback<Parameters<KeyHandler>[0]>;
  moveOnKeyDown?: BooleanOrCallback<Parameters<KeyHandler>[0]>;
}
export type ComboboxSelectProps<T extends ValidComponent = TagName> = Props<
  T,
  ComboboxSelectOptions<T>
>;
