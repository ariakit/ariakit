import { useStoreState } from "@ariakit/react-store";
import {
  createElement,
  createHook,
  forwardRef,
  memo,
} from "@ariakit/react-utils";
import type { Props } from "@ariakit/react-utils";
import type { ElementType } from "react";
import { useMemo } from "react";
import { getPrimitiveValue } from "../checkbox/__utils.ts";
import type { CheckboxStoreValue } from "../checkbox/checkbox-store.ts";
import { useCheckboxStore } from "../checkbox/checkbox-store.ts";
import type { CheckboxOptions } from "../checkbox/checkbox.tsx";
import { useCheckbox } from "../checkbox/checkbox.tsx";
import { useFormItemContext } from "./form-context.tsx";
import type { FormControlOptions } from "./form-control.tsx";
import { useFormControl } from "./form-control.tsx";

const TagName = "input" satisfies ElementType;
type TagName = typeof TagName;

const uncheckedValue: CheckboxStoreValue = [];

/**
 * Returns props to create a `FormCheckbox` component.
 * @see https://ariakit.com/components/form
 * @example
 * ```jsx
 * const store = useFormStore({ defaultValues: { acceptTerms: false } });
 * const props = useFormCheckbox({ store, name: store.names.acceptTerms });
 * <Form store={store}>
 *   <label>
 *     <Role {...props} />
 *     Accept terms
 *   </label>
 * </Form>
 * ```
 */
export const useFormCheckbox = createHook<TagName, FormCheckboxOptions>(
  function useFormCheckbox({
    store,
    name: nameProp,
    value,
    checked,
    defaultChecked,
    ...props
  }) {
    const { store: form, name } = useFormItemContext({
      store,
      name: nameProp,
      component: "FormCheckbox",
    });

    const item = value == null ? null : getPrimitiveValue(value);
    const checkedValue = useMemo(() => (item == null ? [] : [item]), [item]);

    // Checkboxes with the same name share an array value. Each one only follows
    // its own item, so it doesn't render when the others change.
    const checkboxValue = useStoreState(form, ["values"], () => {
      const formValue = form.getValue<CheckboxStoreValue>(name);
      if (item == null) return formValue;
      if (!Array.isArray(formValue)) return formValue;
      return formValue.includes(item) ? checkedValue : uncheckedValue;
    });

    const checkboxStore = useCheckboxStore({
      value: checkboxValue,
      setValue: (nextValue) => {
        const formValue = form.getValue<CheckboxStoreValue>(name);
        const isGroup = Array.isArray(nextValue) && Array.isArray(formValue);
        if (item == null || !isGroup) {
          form.setValue(name, nextValue);
          return;
        }
        const checked = nextValue.includes(item);
        if (checked === formValue.includes(item)) return;
        form.setValue(
          name,
          checked
            ? [...formValue, item]
            : formValue.filter((value) => value !== item),
        );
      },
    });

    props = useCheckbox({ store: checkboxStore, value, checked, ...props });

    props = useFormControl({
      store: form,
      name,
      "aria-labelledby": undefined,
      ...props,
    });

    return props;
  },
);

/**
 * Renders a checkbox input as a form control, representing a boolean, string,
 * number, or array value.
 * @see https://ariakit.com/components/form
 * @example
 * ```jsx {9}
 * const form = useFormStore({
 *   defaultValues: {
 *     acceptTerms: false,
 *   },
 * });
 *
 * <Form store={form}>
 *   <label>
 *     <FormCheckbox name={form.names.acceptTerms} />
 *     Accept terms
 *   </label>
 * </Form>
 * ```
 */
export const FormCheckbox = memo(
  forwardRef(function FormCheckbox(props: FormCheckboxProps) {
    const htmlProps = useFormCheckbox(props);
    return createElement(TagName, htmlProps);
  }),
);

export interface FormCheckboxOptions<T extends ElementType = TagName>
  extends FormControlOptions<T>, Omit<CheckboxOptions<T>, "store" | "name"> {}

export type FormCheckboxProps<T extends ElementType = TagName> = Props<
  T,
  FormCheckboxOptions<T>
>;
