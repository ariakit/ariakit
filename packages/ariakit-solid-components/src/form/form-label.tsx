import type { StringLike } from "@ariakit/components/form/types";
import { useStoreState } from "@ariakit/solid-store";
import { callEvent, createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import { getFirstTabbableIn } from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { merge, omit } from "solid-js";
import { useCollectionItem } from "../collection/collection-item.tsx";
import type { CollectionItemOptions } from "../collection/collection-item.tsx";
import { getFieldItems } from "./__field-items.ts";
import { useFormItem } from "./form-context.tsx";
import type { FormStore } from "./form-store.ts";

const TagName = "label";
type TagName = typeof TagName;

function Span(props: JSX.LabelHTMLAttributes<HTMLLabelElement>) {
  return <span {...(props as JSX.HTMLAttributes<HTMLSpanElement>)} />;
}

const nativeTags = new Set([
  "input",
  "textarea",
  "select",
  "meter",
  "progress",
]);

export function useFormLabel<T extends ValidComponent = TagName>(
  props: FormLabelProps<T>,
): Props<T>;
export function useFormLabel(props: FormLabelProps) {
  const { store, name, itemProps } = useFormItem(props, "FormLabel", "label");
  const field = useStoreState(
    store,
    ["items"],
    ({ items }) => getFieldItems(items, name())?.field,
  );

  const native = () => nativeTags.has(field()?.element?.localName ?? "input");

  const onClick: JSX.EventHandler<HTMLLabelElement, MouseEvent> = (event) => {
    callEvent(props.onClick, event);
    if (event.defaultPrevented) return;
    if (native()) return;

    const node = field()?.element;
    if (!node) return;

    queueMicrotask(() => {
      const target = getFirstTabbableIn(node, true, true);
      target?.focus();

      // Clicking a combobox would also open its popup.
      if (target?.getAttribute("role") !== "combobox") {
        target?.click();
      }
    });
  };

  return useCollectionItem<TagName>(
    merge(omit(props, "store", "name"), itemProps, {
      get render() {
        return props.render ?? (native() ? undefined : Span);
      },
      get for() {
        return props.for ?? (native() ? field()?.id : undefined);
      },
      get style() {
        const style = props.style;
        if (native()) {
          return style;
        }
        if (typeof style === "string") {
          return `cursor:default;${style}`;
        }

        return { cursor: "default", ...style };
      },
      onClick,
    }),
  );
}

/** Labels a field and activates its control when clicked. */
export function FormLabel<T extends ValidComponent = TagName>(
  props: FormLabelProps<T>,
) {
  return createInstance(TagName, useFormLabel(props as FormLabelProps));
}

export interface FormLabelOptions<
  T extends ValidComponent = TagName,
> extends CollectionItemOptions<T> {
  store?: FormStore;
  name: StringLike;
}

export type FormLabelProps<T extends ValidComponent = TagName> = Props<
  T,
  FormLabelOptions<T>
>;
