import { useStoreState } from "@ariakit/solid-store";
import { createInstance, createMergedRef } from "@ariakit/solid-utils";
import type { Props, WrapInstance } from "@ariakit/solid-utils";
import { disabledFromProps } from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import {
  createRenderEffect,
  createSignal,
  untrack,
  merge,
  omit,
} from "solid-js";
import { useCommand } from "../command/command.tsx";
import type { CommandOptions } from "../command/command.tsx";
import { CheckboxCheckedContext } from "./checkbox-checked-context.tsx";
import { useCheckboxContext } from "./checkbox-context.tsx";
import type { CheckboxStore } from "./checkbox-store.ts";

const TagName = "input";
type TagName = typeof TagName;
type HTMLType = HTMLElementTagNameMap[TagName];
type ChangeEvent = Parameters<JSX.ChangeEventHandler<HTMLType, Event>>[0];

function getPrimitiveValue(value: string | number | readonly string[]) {
  return typeof value === "object" ? value.toString() : value;
}

/**
 * Returns live checkbox props, including keyboard support for custom elements.
 */
export function useCheckbox<T extends ValidComponent = TagName>(
  props?: CheckboxProps<T>,
): Props<T>;
export function useCheckbox(props: CheckboxProps = {}) {
  const context = useCheckboxContext();
  const store = () => props.store ?? context;
  const [local, setLocal] = createSignal(
    untrack(() => props.defaultChecked ?? false),
  );

  const checked = useStoreState(store, ["value"], (state) => {
    if (props.checked !== undefined) {
      return props.checked;
    }
    if (state?.value === undefined) {
      return local();
    }
    if (props.value != null) {
      if (Array.isArray(state.value)) {
        return state.value.includes(getPrimitiveValue(props.value));
      }
      return state.value === props.value;
    }

    return state.value === true;
  });

  const [element, setElement] = createSignal<HTMLType>();
  const ref = createMergedRef(props, setElement);

  const native = () =>
    (element()?.localName ?? TagName) === "input" &&
    (!props.type || props.type === "checkbox");

  const isChecked = () => checked() === true;

  // A click can mutate the DOM without changing any signal, for example if the
  // owner declines a controlled change. Reconcile after the handler.
  const [changed, invalidate] = createSignal(undefined, { equals: false });

  createRenderEffect(
    () => {
      changed();

      return {
        node: element(),
        state: checked(),
        input: native(),
        name: props.name,
        value: props.value,
      };
    },
    ({ node, state, input, name, value }) => {
      if (!node) return;
      node.indeterminate = state === "mixed";
      node.checked = state === true;
      if (input) return;

      if (name !== undefined) {
        node.name = name;
      }
      if (value !== undefined) {
        node.value = String(value);
      }
    },
  );

  const onChange = (
    event: ChangeEvent | Parameters<JSX.EventHandler<HTMLType, MouseEvent>>[0],
  ) => {
    invalidate(undefined);
    if (disabledFromProps(props)) {
      event.stopPropagation();
      event.preventDefault();
      return;
    }

    const node = event.currentTarget;
    node.indeterminate = checked() === "mixed";
    if (!native()) {
      node.checked = !node.checked;
    }

    const handler = props.onChange;
    if (typeof handler === "function") {
      handler(event as ChangeEvent);
    } else if (handler) {
      handler[0](handler[1], event as ChangeEvent);
    }
    if (event.defaultPrevented) return;

    const next = node.checked;
    setLocal(next);
    store()?.setValue((previous) => {
      if (props.value == null) {
        return next;
      }

      const value = getPrimitiveValue(props.value);
      if (!Array.isArray(previous)) {
        return previous === value ? false : value;
      }
      if (!next) {
        return previous.filter((item) => item !== value);
      }

      return previous.includes(value) ? previous : [...previous, value];
    });
  };

  const onClick: JSX.EventHandler<HTMLType, MouseEvent> = (event) => {
    const handler = props.onClick;
    if (typeof handler === "function") {
      handler(event);
    } else if (handler) {
      handler[0](handler[1], event);
    }
    if (event.defaultPrevented) return;
    if (native()) return;

    // A custom checkbox has no native change event.
    onChange(event);
  };

  const wrapInstance: WrapInstance = (element) => (
    <CheckboxCheckedContext value={isChecked}>
      {props.wrapInstance ? props.wrapInstance(element) : element()}
    </CheckboxCheckedContext>
  );

  const rest = omit(
    props,
    "store",
    "name",
    "value",
    "checked",
    "defaultChecked",
  );

  // An omitted value must retain the browser's default checkbox value ("on").
  const field = {
    get name() {
      return native() ? props.name : undefined;
    },
  };

  return useCommand<TagName>(
    merge(
      rest,
      {
        get clickOnEnter() {
          return props.clickOnEnter ?? !native();
        },
        get role() {
          return props.role ?? (native() ? undefined : "checkbox");
        },
        get type() {
          return props.type ?? (native() ? "checkbox" : undefined);
        },
        get "aria-checked"() {
          return (
            props["aria-checked"] ??
            (checked() === "mixed" ? "mixed" : isChecked() ? "true" : "false")
          );
        },
        get checked() {
          return isChecked();
        },
        get ref() {
          return ref();
        },
        onChange,
        onClick,
        wrapInstance,
      },
      field,
      () =>
        native() && props.value != null
          ? { value: getPrimitiveValue(props.value) }
          : {},
    ),
  );
}

/** Renders a native checkbox or an accessible custom checkbox. */
export function Checkbox<T extends ValidComponent = TagName>(
  props: CheckboxProps<T>,
) {
  return createInstance(TagName, useCheckbox(props as CheckboxProps));
}

export interface CheckboxOptions<
  T extends ValidComponent = TagName,
> extends CommandOptions<T> {
  /** Defaults to the closest CheckboxProvider's store. */
  store?: CheckboxStore;
  /** Native form field name. */
  name?: string;
  /**
   * Value to toggle in a store, including a shared array of selected values.
   */
  value?: string | number | readonly string[];
  /** Initial checked state when neither checked nor a store is provided. */
  defaultChecked?: boolean | "mixed";
  /** Controlled state. A mixed checkbox is indeterminate. */
  checked?: boolean | "mixed";
  /** Called when the checked state changes. */
  onChange?: JSX.ChangeEventHandlerUnion<HTMLType, Event>;
}

export type CheckboxProps<T extends ValidComponent = TagName> = Props<
  T,
  CheckboxOptions<T>
>;
