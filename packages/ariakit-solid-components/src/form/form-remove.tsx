import type { StringLike } from "@ariakit/components/form/types";
import { callEvent, createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import { isTextField } from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { merge, omit } from "solid-js";
import { useButton } from "../button/button.tsx";
import type { ButtonOptions } from "../button/button.tsx";
import { useFormItemContext } from "./form-context.tsx";
import type { FormStore, FormStoreState } from "./form-store.ts";
import { getArrayFieldIndex, isArrayFieldName } from "./utils.ts";

const TagName = "button";
type TagName = typeof TagName;

function findNextOrPreviousField(
  items: FormStoreState["items"] | undefined,
  name: string,
  index: number,
) {
  const fields = items?.filter(
    (item) => item.type === "field" && isArrayFieldName(item.name, name),
  );
  const nextField = fields?.find(
    (field) => getArrayFieldIndex(field.name, name) > index,
  );
  if (nextField) {
    return nextField;
  }

  return fields
    ?.reverse()
    .find((field) => getArrayFieldIndex(field.name, name) < index);
}

function findPushButton(
  items: FormStoreState["items"] | undefined,
  name: string,
) {
  return items?.find((item) => item.type === "button" && item.name === name);
}

export function useFormRemove<T extends ValidComponent = TagName>(
  props: FormRemoveProps<T>,
): Props<T>;
export function useFormRemove(props: FormRemoveProps) {
  const { store, name } = useFormItemContext(props, "FormRemove");

  const onClick: JSX.EventHandler<HTMLButtonElement, MouseEvent> = (event) => {
    callEvent(props.onClick, event);
    if (event.defaultPrevented) return;

    const form = store();
    const key = name();
    const index = props.index;
    form.removeValue(key, index);
    if (props.autoFocusOnClick === false) return;

    const { items } = form.getState();
    const element = findNextOrPreviousField(items, key, index)?.element;
    if (element) {
      element.focus();
      if (isTextField(element)) {
        element.select();
      }
    } else {
      findPushButton(items, key)?.element?.focus();
    }
  };

  return useButton<TagName>(
    merge(omit(props, "store", "name", "index", "autoFocusOnClick"), {
      onClick,
    }),
  );
}

/** Removes an array entry and focuses a neighbor or the add button. */
export function FormRemove<T extends ValidComponent = TagName>(
  props: FormRemoveProps<T>,
) {
  return createInstance(TagName, useFormRemove(props as FormRemoveProps));
}

export interface FormRemoveOptions<
  T extends ValidComponent = TagName,
> extends ButtonOptions<T> {
  store?: FormStore;
  name: StringLike;
  index: number;
  autoFocusOnClick?: boolean;
}
export type FormRemoveProps<T extends ValidComponent = TagName> = Props<
  T,
  FormRemoveOptions<T>
>;
