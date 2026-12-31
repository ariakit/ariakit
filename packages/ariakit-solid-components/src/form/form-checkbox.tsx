import { useStoreState } from "@ariakit/solid-store";
import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import type { ValidComponent } from "@solidjs/web";
import { createMemo, merge, omit } from "solid-js";
import { createCheckboxStore } from "../checkbox/checkbox-store.ts";
import type { CheckboxStoreValue } from "../checkbox/checkbox-store.ts";
import { useCheckbox } from "../checkbox/checkbox.tsx";
import type { CheckboxOptions } from "../checkbox/checkbox.tsx";
import { useFormItemContext } from "./form-context.tsx";
import { useFormControl } from "./form-control.tsx";
import type { FormControlOptions } from "./form-control.tsx";

const TagName = "input";
type TagName = typeof TagName;

const unchecked: CheckboxStoreValue = [];

export function useFormCheckbox<T extends ValidComponent = TagName>(
  props: FormCheckboxProps<T>,
): Props<T>;
export function useFormCheckbox(props: FormCheckboxProps) {
  const { store, name } = useFormItemContext(props, "FormCheckbox");
  const item = () =>
    typeof props.value === "object" ? props.value.toString() : props.value;
  const selected = createMemo(() => {
    const value = item();
    return value == null ? unchecked : [value];
  });

  // Siblings share an array, but each checkbox only follows its own selection.
  const value = useStoreState(store, ["values"], () => {
    const current = store().getValue<CheckboxStoreValue>(name());
    const key = item();
    if (key == null || !Array.isArray(current)) {
      return current ?? false;
    }

    return current.includes(key) ? selected() : unchecked;
  });

  const checkbox = createCheckboxStore({
    get value() {
      return value();
    },
    setValue(next) {
      const form = store();
      const key = item();
      const current = form.getValue<CheckboxStoreValue>(name());
      if (key == null || !Array.isArray(next) || !Array.isArray(current)) {
        form.setValue(name(), next);
        return;
      }

      const checked = next.includes(key);
      if (checked === current.includes(key)) return;
      form.setValue(
        name(),
        checked ? [...current, key] : current.filter((entry) => entry !== key),
      );
    },
  });

  const input = useCheckbox<TagName>(
    merge(omit(props, "store", "name", "defaultChecked"), {
      store: checkbox,
      get name() {
        return name();
      },
    }),
  );

  return useFormControl<TagName>(
    merge(input, {
      get store() {
        return store();
      },
      get name() {
        return name();
      },
      get "aria-labelledby"() {
        return props["aria-labelledby"];
      },
    }),
  );
}

/** Toggles a boolean field or membership in a shared array field. */
export function FormCheckbox<T extends ValidComponent = TagName>(
  props: FormCheckboxProps<T>,
) {
  return createInstance(TagName, useFormCheckbox(props as FormCheckboxProps));
}

export interface FormCheckboxOptions<T extends ValidComponent = TagName>
  extends FormControlOptions<T>, Omit<CheckboxOptions<T>, "store" | "name"> {}
export type FormCheckboxProps<T extends ValidComponent = TagName> = Props<
  T,
  FormCheckboxOptions<T>
>;
