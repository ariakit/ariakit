import { useStoreState } from "@ariakit/solid-store";
import { createInstance, callEvent } from "@ariakit/solid-utils";
import type { Props, WrapInstance } from "@ariakit/solid-utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { merge, omit, Show } from "solid-js";
import { useButton } from "../button/button.tsx";
import type { ButtonOptions } from "../button/button.tsx";
import { useAttribute } from "./__utils.ts";
import {
  useComboboxProviderContext,
  useComboboxStoreSource,
} from "./combobox-context.tsx";
import type { ComboboxStore } from "./combobox-store.ts";
const TagName = "button";
type TagName = typeof TagName;
function Icon() {
  return (
    <svg
      aria-hidden="true"
      display="block"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-linejoin="round"
      stroke-width={1.5}
      width="1em"
      height="1em"
      pointer-events="none"
    >
      <line x1="5" y1="5" x2="11" y2="11" />
      <line x1="5" y1="11" x2="11" y2="5" />
    </svg>
  );
}

export function useComboboxCancel<T extends ValidComponent = TagName>(
  props?: ComboboxCancelProps<T>,
): Props<T>;
export function useComboboxCancel(props: ComboboxCancelProps = {}) {
  const store = useComboboxStoreSource(
    props,
    "ComboboxCancel",
    useComboboxProviderContext(),
  );

  const composite = useStoreState(store, "compositeElement");

  const onClick: JSX.EventHandler<HTMLButtonElement, MouseEvent> = (event) => {
    callEvent(props.onClick, event);
    if (event.defaultPrevented) return;
    store().move(null);
    store().setInputValue("");
  };

  const id = useAttribute(composite, "id");
  const empty = useStoreState(
    store,
    ["inputValue"],
    (state) => !state.inputValue,
  );

  const wrapInstance: WrapInstance = (render) => (
    <Show when={!props.hideWhenEmpty || !empty()}>
      {props.wrapInstance ? props.wrapInstance(render) : render()}
    </Show>
  );

  return useButton(
    merge(omit(props, "store", "hideWhenEmpty"), {
      get "aria-label"() {
        return props["aria-label"] ?? "Clear input";
      },
      get "aria-controls"() {
        return props["aria-controls"] ?? id();
      },
      wrapInstance,
      get children() {
        return props.children ?? <Icon />;
      },
      onClick,
    }),
  );
}

/** Clears the input and returns focus to it. */
export function ComboboxCancel<T extends ValidComponent = TagName>(
  props: ComboboxCancelProps<T>,
) {
  return createInstance(
    TagName,
    useComboboxCancel(props as ComboboxCancelProps),
  );
}

export interface ComboboxCancelOptions<
  T extends ValidComponent = TagName,
> extends ButtonOptions<T> {
  store?: ComboboxStore;
  hideWhenEmpty?: boolean;
}
export type ComboboxCancelProps<T extends ValidComponent = TagName> = Props<
  T,
  ComboboxCancelOptions<T>
>;
