import {
  createInstance,
  callEvent,
  createMergedRef,
} from "@ariakit/solid-utils";
import type { Props, Options, WrapInstance } from "@ariakit/solid-utils";
import { isServer } from "@solidjs/web";
import type { JSX, ValidComponent } from "@solidjs/web";
import { createSignal, createUniqueId, merge, omit, onCleanup } from "solid-js";
import { useComboboxElement } from "./__utils.ts";
import {
  useComboboxStoreSource,
  useComboboxProviderContext,
} from "./combobox-context.tsx";
import type { ComboboxStore } from "./combobox-store.ts";
const TagName = "div";
type TagName = typeof TagName;

export function useComboboxSelectLabel<T extends ValidComponent = TagName>(
  props?: ComboboxSelectLabelProps<T>,
): Props<T>;
export function useComboboxSelectLabel(props: ComboboxSelectLabelProps = {}) {
  const store = useComboboxStoreSource(
    props,
    "ComboboxSelectLabel",
    useComboboxProviderContext(),
  );

  const fallback = createUniqueId();
  const [element, setElement] = createSignal<
    HTMLElementTagNameMap[TagName] | undefined
  >(undefined, { ownedWrite: true });
  const ref = createMergedRef(props, setElement);
  useComboboxElement(store, "selectLabelElement", element);

  const wrapInstance: WrapInstance = (render) => {
    if (!isServer) {
      onCleanup(() => setElement(undefined));
    }
    return props.wrapInstance ? props.wrapInstance(render) : render();
  };

  const onClick: JSX.EventHandler<HTMLDivElement, MouseEvent> = (event) => {
    callEvent(props.onClick, event);
    if (event.defaultPrevented) return;
    queueMicrotask(() => store().getState().selectElement?.focus());
  };

  return merge(omit(props, "store"), {
    get id() {
      return props.id || fallback;
    },
    get ref() {
      return ref();
    },
    wrapInstance,
    onClick,
    get style() {
      const style = props.style;
      return typeof style === "string"
        ? "cursor:default;" + style
        : { cursor: "default", ...style };
    },
  });
}

/** Labels the select button and forwards focus on click. */
export function ComboboxSelectLabel<T extends ValidComponent = TagName>(
  props: ComboboxSelectLabelProps<T>,
) {
  return createInstance(
    TagName,
    useComboboxSelectLabel(props as ComboboxSelectLabelProps),
  );
}

export interface ComboboxSelectLabelOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {
  store?: ComboboxStore;
}
export type ComboboxSelectLabelProps<T extends ValidComponent = TagName> =
  Props<T, ComboboxSelectLabelOptions<T>>;
