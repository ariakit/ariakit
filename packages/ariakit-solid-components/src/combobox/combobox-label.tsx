import { useStoreState } from "@ariakit/solid-store";
import { createInstance, createMergedRef } from "@ariakit/solid-utils";
import type { Props, Options, WrapInstance } from "@ariakit/solid-utils";
import { isServer } from "@solidjs/web";
import type { ValidComponent } from "@solidjs/web";
import { createSignal, createUniqueId, merge, omit, onCleanup } from "solid-js";
import { useComboboxElement, useAttribute } from "./__utils.ts";
import {
  useComboboxStoreSource,
  useComboboxProviderContext,
  useComboboxScopedContext,
} from "./combobox-context.tsx";
import type { ComboboxStore } from "./combobox-store.ts";
const TagName = "label";
type TagName = typeof TagName;

export function useComboboxLabel<T extends ValidComponent = TagName>(
  props?: ComboboxLabelProps<T>,
): Props<T>;
export function useComboboxLabel(props: ComboboxLabelProps = {}) {
  const store = useComboboxStoreSource(
    props,
    "ComboboxLabel",
    useComboboxProviderContext() ?? useComboboxScopedContext(true),
  );

  const fallback = createUniqueId();
  const [element, setElement] = createSignal<
    HTMLElementTagNameMap[TagName] | undefined
  >(undefined, { ownedWrite: true });
  const ref = createMergedRef(props, setElement);
  useComboboxElement(store, "labelElement", element);

  const wrapInstance: WrapInstance = (render) => {
    if (!isServer) {
      onCleanup(() => setElement(undefined));
    }
    return props.wrapInstance ? props.wrapInstance(render) : render();
  };

  const inputId = useAttribute(useStoreState(store, "inputElement"), "id");

  return merge(omit(props, "store"), {
    get id() {
      return props.id || fallback;
    },
    get ref() {
      return ref();
    },
    wrapInstance,
    get for() {
      return props.for ?? inputId();
    },
  });
}

/** Labels the editable combobox input. */
export function ComboboxLabel<T extends ValidComponent = TagName>(
  props: ComboboxLabelProps<T>,
) {
  return createInstance(TagName, useComboboxLabel(props as ComboboxLabelProps));
}

export interface ComboboxLabelOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {
  store?: ComboboxStore;
}
export type ComboboxLabelProps<T extends ValidComponent = TagName> = Props<
  T,
  ComboboxLabelOptions<T>
>;
