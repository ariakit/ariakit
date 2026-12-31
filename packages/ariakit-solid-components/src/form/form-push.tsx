import type { StringLike } from "@ariakit/components/form/types";
import { useStoreState } from "@ariakit/solid-store";
import { callEvent, createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { createEffect, createSignal, merge, omit } from "solid-js";
import { useButton } from "../button/button.tsx";
import type { ButtonOptions } from "../button/button.tsx";
import { useCollectionItem } from "../collection/collection-item.tsx";
import type { CollectionItemOptions } from "../collection/collection-item.tsx";
import { useFormItem } from "./form-context.tsx";
import type { FormStore } from "./form-store.ts";
import { getArrayFieldIndex } from "./utils.ts";

const TagName = "button";
type TagName = typeof TagName;

export function useFormPush<T extends ValidComponent = TagName>(
  props: FormPushProps<T>,
): Props<T>;
export function useFormPush(props: FormPushProps) {
  const { store, name, itemProps } = useFormItem(props, "FormPush", "button");
  const items = useStoreState(store, "items");
  const [index, setIndex] = createSignal<number>();

  // Registration is asynchronous, so keep waiting for the new field to mount.
  createEffect(
    () => {
      const target = index();
      if (target == null) return;

      return items().find(
        (item) =>
          item.type === "field" &&
          getArrayFieldIndex(item.name, name()) === target,
      )?.element;
    },
    (node) => {
      if (!node) return;
      node.focus();
      setIndex(undefined);
    },
  );

  const onClick: JSX.EventHandler<HTMLButtonElement, MouseEvent> = (event) => {
    callEvent(props.onClick, event);
    if (event.defaultPrevented) return;

    const form = store();
    const length = form.getValue<unknown[]>(name())?.length ?? 0;
    form.pushValue(name(), props.value);
    if (props.autoFocusOnClick !== false) {
      setIndex(length);
    }
  };

  const button = useButton<TagName>(
    merge(omit(props, "store", "name", "value", "autoFocusOnClick"), {
      onClick,
    }),
  );

  return useCollectionItem<TagName>(merge(button, itemProps));
}

/** Appends an array entry and focuses its first control when it mounts. */
export function FormPush<T extends ValidComponent = TagName>(
  props: FormPushProps<T>,
) {
  return createInstance(TagName, useFormPush(props as FormPushProps));
}

export interface FormPushOptions<T extends ValidComponent = TagName>
  extends ButtonOptions<T>, CollectionItemOptions<T> {
  store?: FormStore;
  name: StringLike;
  value: unknown;
  autoFocusOnClick?: boolean;
}
export type FormPushProps<T extends ValidComponent = TagName> = Props<
  T,
  FormPushOptions<T>
>;
