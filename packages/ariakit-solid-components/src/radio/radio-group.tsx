import { callEvent, createInstance } from "@ariakit/solid-utils";
import type { Props, WrapInstance } from "@ariakit/solid-utils";
import {
  disabledFromProps,
  invariant,
  isFocusEventOutside,
} from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { createSignal, merge, omit, useContext } from "solid-js";
import { useComposite } from "../composite/composite.tsx";
import type { CompositeOptions } from "../composite/composite.tsx";
import { useGroup } from "../group/group.tsx";
import {
  RadioGroupChangeContext,
  RadioGroupDisabledContext,
  RadioScopedContextProvider,
  useRadioProviderContext,
} from "./radio-context.tsx";
import type { RadioStore } from "./radio-store.ts";

const TagName = "div";
type TagName = typeof TagName;

function isCheckedRadio(element?: HTMLElement | null) {
  if (!element) return false;
  if (element.localName === "input") {
    const input = element as HTMLInputElement;
    if (input.type === "radio") {
      return input.checked;
    }
  }

  return (
    element.getAttribute("role") === "radio" &&
    element.getAttribute("aria-checked") === "true"
  );
}

/** Returns props for a labelled group of radios with a single tab stop. */
export function useRadioGroup<T extends ValidComponent = TagName>(
  props?: RadioGroupProps<T>,
): Props<T>;
export function useRadioGroup(props: RadioGroupProps = {}) {
  const context = useRadioProviderContext();

  const store = () => {
    const value = props.store ?? context;
    invariant(
      value,
      process.env.NODE_ENV !== "production" &&
        "RadioGroup must receive a `store` prop or be wrapped in a RadioProvider component.",
    );

    return value;
  };

  const parentDisabled = useContext(RadioGroupDisabledContext);
  const disabled = () => parentDisabled() || disabledFromProps(props);
  const [read, notify] = createSignal<void>(undefined, { equals: false });
  const changes = { read, notify };

  const wrapInstance: WrapInstance = (render) => (
    <RadioScopedContextProvider value={store()}>
      <RadioGroupDisabledContext value={disabled}>
        <RadioGroupChangeContext value={changes}>
          {props.wrapInstance ? props.wrapInstance(render) : render()}
        </RadioGroupChangeContext>
      </RadioGroupDisabledContext>
    </RadioScopedContextProvider>
  );

  const onBlurCapture: JSX.FocusEventHandler<HTMLElement, FocusEvent> = (
    event,
  ) => {
    callEvent(props.onBlurCapture, event);
    if (event.defaultPrevented) return;
    if (!isFocusEventOutside(event)) return;

    const { renderedItems } = store().getState();
    const checked = renderedItems.find((item) => isCheckedRadio(item.element));
    if (checked) {
      store().setActiveId(checked.id);
    }
  };

  const group = useGroup<TagName>(
    merge(omit(props, "store"), {
      get role() {
        return props.role ?? "radiogroup";
      },
      get "aria-disabled"() {
        return disabled() ? ("true" as const) : undefined;
      },
      onBlurCapture,
      wrapInstance,
    }),
  );

  return useComposite<TagName>(
    merge(group, {
      get store() {
        return store();
      },
    }),
  );
}

/** Renders a radio group, optionally labelled by a RadioGroupLabel. */
export function RadioGroup<T extends ValidComponent = TagName>(
  props: RadioGroupProps<T>,
) {
  return createInstance(TagName, useRadioGroup(props as RadioGroupProps));
}

export interface RadioGroupOptions<
  T extends ValidComponent = TagName,
> extends CompositeOptions<T> {
  store?: RadioStore;
  /** Disable all radios in the group. */
  disabled?: boolean;
}

export type RadioGroupProps<T extends ValidComponent = TagName> = Props<
  T,
  RadioGroupOptions<T>
>;
