import { useStoreState } from "@ariakit/solid-store";
import {
  callEvent,
  createInstance,
  createMergedRef,
} from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import { disabledFromProps } from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import {
  createEffect,
  createSignal,
  createUniqueId,
  merge,
  omit,
  useContext,
} from "solid-js";
import { useCompositeItem } from "../composite/composite-item.tsx";
import type { CompositeItemOptions } from "../composite/composite-item.tsx";
import {
  RadioGroupChangeContext,
  RadioGroupDisabledContext,
  useRadioContext,
} from "./radio-context.tsx";
import type { RadioStore } from "./radio-store.ts";

const TagName = "input";
type TagName = typeof TagName;
type HTMLType = HTMLElementTagNameMap[TagName];
type ChangeEvent = Parameters<JSX.ChangeEventHandler<HTMLType, Event>>[0];

/** Returns props for a native radio or a custom radio button. */
export function useRadio<T extends ValidComponent = TagName>(
  props: RadioProps<T>,
): Props<T>;
export function useRadio(props: RadioProps) {
  const context = useRadioContext();
  const store = () => props.store ?? context;
  const groupDisabled = useContext(RadioGroupDisabledContext);
  const disabled = () => groupDisabled() || disabledFromProps(props);
  const defaultId = createUniqueId();
  const id = () => props.id || defaultId;
  const [element, setElement] = createSignal<HTMLType>();
  const ref = createMergedRef(props, setElement);

  const native = () =>
    (element()?.localName ?? TagName) === "input" &&
    (!props.type || props.type === "radio");

  const checked = useStoreState(
    store,
    ["value"],
    (state) => props.checked ?? (state && state.value === props.value),
  );

  // Give each group a distinct native name, even inside the same form.
  const storeId = useStoreState(store, "id");
  const name = () => props.name ?? storeId();

  createEffect(
    () => checked() && { store: store(), id: id() },
    (active) => {
      if (!active) return;
      if (!active.store) return;
      if (active.store.getState().activeId !== active.id) {
        active.store.setActiveId(active.id);
      }
    },
  );

  const groupChanges = useContext(RadioGroupChangeContext);
  const [changed, invalidate] = createSignal(undefined, { equals: false });

  // Run after the native-only attributes have been removed from custom renders.
  createEffect(
    () => {
      changed();
      groupChanges?.read();

      return {
        node: element(),
        input: native(),
        selected: checked(),
        field: name(),
        value: props.value,
      };
    },
    ({ node, input, selected, field, value }) => {
      if (!node) return;
      if (selected !== undefined) {
        node.checked = selected;
      }
      if (input) return;

      if (field !== undefined) {
        node.name = field;
      }
      node.value = String(value);
    },
  );

  const onChange = (
    event: ChangeEvent | Parameters<JSX.EventHandler<HTMLType, MouseEvent>>[0],
  ) => {
    if (groupChanges && native()) {
      groupChanges.notify();
    } else {
      invalidate(undefined);
    }
    if (disabled()) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    // Explicit checked=false wins over a stale store after a controlled reset.
    if (store()?.getState().value === props.value && props.checked !== false)
      return;

    if (!native()) {
      event.currentTarget.checked = true;
    }
    callEvent(props.onChange, event as ChangeEvent);
    if (!event.defaultPrevented) {
      store()?.setValue(props.value);
    }
  };

  const onClick: JSX.EventHandler<HTMLType, MouseEvent> = (event) => {
    callEvent(props.onClick, event);
    if (event.defaultPrevented) return;
    if (native()) return;
    onChange(event);
  };

  const onFocus: JSX.FocusEventHandler<HTMLType, FocusEvent> = (event) => {
    callEvent(props.onFocus, event);
    if (event.defaultPrevented) return;
    if (!native()) return;
    if (disabled()) return;

    const state = store()?.getState();
    if (!state?.moves) return;
    if (state.activeId !== id()) return;

    // Composite prevents native arrow-key selection. A click delivers a real
    // change event with checked already set, including to form listeners.
    if (!event.currentTarget.checked) {
      event.currentTarget.click();
    }
  };

  return useCompositeItem<TagName>(
    merge(omit(props, "store", "name", "value", "checked"), {
      get store() {
        return store();
      },
      get id() {
        return id();
      },
      get ref() {
        return ref();
      },
      get disabled() {
        return disabled() || undefined;
      },
      get clickOnEnter() {
        return props.clickOnEnter ?? !native();
      },
      get role() {
        return props.role ?? (native() ? undefined : "radio");
      },
      get type() {
        return props.type ?? (native() ? "radio" : undefined);
      },
      get name() {
        return native() ? name() : undefined;
      },
      get value() {
        return native() ? props.value : undefined;
      },
      get checked() {
        return checked();
      },
      get "aria-checked"() {
        const value = checked();

        return (
          props["aria-checked"] ??
          (value === undefined ? undefined : value ? "true" : "false")
        );
      },
      onChange,
      onClick,
      onFocus,
    }),
  );
}

/** Renders one choice in a RadioGroup. */
export function Radio<T extends ValidComponent = TagName>(
  props: RadioProps<T>,
) {
  return createInstance(TagName, useRadio(props as RadioProps));
}

export interface RadioOptions<
  T extends ValidComponent = TagName,
> extends CompositeItemOptions<T> {
  /** Defaults to the closest RadioGroup or RadioProvider store. */
  store?: RadioStore;
  /** The value selected by this radio. */
  value: string | number;
  /** Native form field name. Defaults to the radio store ID. */
  name?: string;
  /** Controlled checked state, overriding the store value. */
  checked?: boolean;
  onChange?: JSX.ChangeEventHandlerUnion<HTMLType, Event>;
}

export type RadioProps<T extends ValidComponent = TagName> = Props<
  T,
  RadioOptions<T>
>;
