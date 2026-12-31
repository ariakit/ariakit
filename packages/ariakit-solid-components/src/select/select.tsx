import { useStoreState } from "@ariakit/solid-store";
import { callEvent, createInstance } from "@ariakit/solid-utils";
import type { Props, WrapInstance } from "@ariakit/solid-utils";
import {
  disabledFromProps,
  getPopupRole,
  invariant,
  isFalsyBooleanCallback,
  queueBeforeEvent,
  toArray,
} from "@ariakit/utils";
import type { BooleanOrCallback } from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import {
  createMemo,
  createRenderEffect,
  createSignal,
  For,
  merge,
  omit,
  Show,
} from "solid-js";
import { useAttribute } from "../combobox/__utils.ts";
import type { CompositeTypeaheadOptions } from "../composite/composite-typeahead.tsx";
import { useCompositeTypeahead } from "../composite/composite-typeahead.tsx";
import { getBasePlacement } from "../popover/__utils.ts";
import type { PopoverDisclosureOptions } from "../popover/popover-disclosure.tsx";
import { usePopoverDisclosure } from "../popover/popover-disclosure.tsx";
import { getVisuallyHiddenStyle } from "../visually-hidden/visually-hidden.tsx";
import { useSelectRef } from "./__utils.ts";
import { SelectArrow } from "./select-arrow.tsx";
import {
  SelectScopedContextProvider,
  useSelectProviderContext,
} from "./select-context.tsx";
import type { SelectStore, SelectStoreValue } from "./select-store.ts";
import { SelectValue } from "./select-value.tsx";

const TagName = "button";
type TagName = typeof TagName;
type KeyHandler = JSX.EventHandler<HTMLButtonElement, KeyboardEvent>;

// Closed navigation skips actions without a value, even across loop boundaries.
function nextWithValue(store: SelectStore, next: SelectStore["next"]) {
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
  options: SelectProps;
  store: SelectStore;
  value: SelectStoreValue;
  labelId?: string;
  onChange: (value: SelectStoreValue) => void;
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
        option.defaultSelected = active;
        option.selected = active;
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

export function useSelect<T extends ValidComponent = TagName>(
  props?: SelectProps<T>,
): Props<T>;
export function useSelect(props: SelectProps = {}) {
  const context = useSelectProviderContext();

  const store = () => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "Select must receive a `store` prop or be wrapped in a SelectProvider component.",
    );

    return store;
  };

  const value = useStoreState(store, "value");
  const content = useStoreState(store, "contentElement");
  const contentRole = useAttribute(content, "role");
  const labelId = useAttribute(useStoreState(store, "labelElement"), "id");
  const ref = useSelectRef(props, store, "selectElement");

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

  const [autofilled, setAutofilled] = createSignal<
    SelectStoreValue | undefined
  >(undefined, { ownedWrite: true });

  createRenderEffect(value, (next) => {
    setAutofilled((current) => (current === next ? current : undefined));
  });

  // Keep the trigger in a stable wrapper when the form name changes.
  const wrapInstance: WrapInstance = (render) => (
    <SelectScopedContextProvider value={store()}>
      <Show when={!!props.name}>
        <NativeSelect
          options={props}
          store={store()}
          value={value()}
          labelId={labelId()}
          onChange={(next) => {
            setAutofilled(next);
            store().setValue(next);
          }}
        />
      </Show>
      {ref.wrapInstance(render)}
    </SelectScopedContextProvider>
  );

  const rest = omit(
    props,
    "name",
    "form",
    "required",
    "showOnKeyDown",
    "moveOnKeyDown",
    "toggleOnPress",
    "typeahead",
    "onKeyDownCapture",
  );

  const disclosure = usePopoverDisclosure<TagName>(
    merge(rest, ref, {
      get store() {
        return store();
      },
      get role() {
        return props.role ?? ("combobox" as const);
      },
      get "aria-autocomplete"() {
        return props["aria-autocomplete"] ?? ("none" as const);
      },
      get "aria-labelledby"() {
        return (
          props["aria-labelledby"] ??
          (props["aria-label"] != null ? undefined : labelId())
        );
      },
      get "aria-haspopup"() {
        contentRole();
        const role = getPopupRole(content());

        return (
          props["aria-haspopup"] ??
          (typeof role === "string" ? role : "listbox")
        );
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
              <SelectValue />
              <SelectArrow />
            </>
          )
        );
      },
      get toggleOnClick() {
        return props.toggleOnClick ?? props.toggleOnPress;
      },
      onKeyDown,
      wrapInstance,
    }),
  );

  return useCompositeTypeahead<TagName>(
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
}

/**
 * A select trigger with keyboard navigation, typeahead and native form support.
 */
export function Select<T extends ValidComponent = TagName>(
  props: SelectProps<T>,
) {
  return createInstance(TagName, useSelect(props as SelectProps));
}

export interface SelectOptions<T extends ValidComponent = TagName>
  extends
    PopoverDisclosureOptions<T>,
    Omit<CompositeTypeaheadOptions<T>, "store"> {
  store?: SelectStore;
  /**
   * A form field name enables the native select for submission and autofill.
   */
  name?: string;
  form?: string;
  required?: boolean;
  /** Show the list on arrow keys along the popup's placement axis. */
  showOnKeyDown?: BooleanOrCallback<Parameters<KeyHandler>[0]>;
  /** Move through enabled values with arrow keys while the list is closed. */
  moveOnKeyDown?: BooleanOrCallback<Parameters<KeyHandler>[0]>;
  /** @deprecated Use toggleOnClick instead. */
  toggleOnPress?: BooleanOrCallback<
    (MouseEvent | KeyboardEvent) & { currentTarget: HTMLElement }
  >;
}

export type SelectProps<T extends ValidComponent = TagName> = Props<
  T,
  SelectOptions<T>
>;
