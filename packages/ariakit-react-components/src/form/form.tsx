import { get } from "@ariakit/components/form/form-store";
import { useStoreState } from "@ariakit/react-store";
import {
  useEvent,
  useInitialValue,
  useMergeRefs,
  useTagName,
  useUpdateEffect,
  useWrapElement,
  createElement,
  createHook,
  forwardRef,
} from "@ariakit/react-utils";
import type { Options, Props } from "@ariakit/react-utils";
import { isTextField, invariant, sortBasedOnDOMPosition } from "@ariakit/utils";
import type { ElementType, FocusEvent, FormEvent } from "react";
import { useEffect, useRef } from "react";
import { FormScopedContextProvider, useFormContext } from "./form-context.tsx";
import type { FormStore, FormStoreState } from "./form-store.ts";

const TagName = "form" satisfies ElementType;
type TagName = typeof TagName;
type HTMLType = HTMLElementTagNameMap[TagName];

interface Rejection {
  errors: FormStoreState["errors"];
  /**
   * The names of the fields that were mounted at the failure, and of the
   * rejected fields that have mounted since then.
   */
  mountedNames: Set<string>;
}

function isField(element: HTMLElement, items: FormStoreState["items"]) {
  return items.some(
    (item) => item.type === "field" && item.element === element,
  );
}

function focusFirstInvalidField(items: FormStoreState["items"]) {
  // Filter before sorting. An item without an element has no position in the
  // document, so it could leave the items around it out of order.
  const invalidFields = items.filter(
    (item) =>
      item.type === "field" &&
      item.element?.getAttribute("aria-invalid") === "true",
  );
  const [field] = sortBasedOnDOMPosition(invalidFields, (item) => item.element);
  const element = field?.element;
  if (!element) return false;
  element.focus();
  if (isTextField(element)) {
    element.select();
  }
  return true;
}

function addMountedFieldNames(
  names: Set<string>,
  items: FormStoreState["items"],
) {
  for (const item of items) {
    if (item.type !== "field") continue;
    // Items passed to the store have no element until their field mounts.
    if (!item.element) continue;
    names.add(item.name);
  }
  return names;
}

/**
 * Returns props to create a `Form` component.
 * @see https://ariakit.com/components/form
 * @example
 * ```jsx
 * const store = useFormStore();
 * const props = useForm({ store, render: <form /> });
 * <Role {...props} />
 * ```
 */
export const useForm = createHook<TagName, FormOptions>(function useForm({
  store,
  validateOnChange = true,
  validateOnBlur = true,
  resetOnUnmount = false,
  resetOnSubmit = true,
  autoFocusOnSubmit = true,
  ...props
}) {
  const context = useFormContext();
  store = store || context;

  invariant(
    store,
    process.env.NODE_ENV !== "production" &&
      "Form must receive a `store` prop or be wrapped in a FormProvider component.",
  );

  const ref = useRef<HTMLType>(null);
  const values = useStoreState(store, "values");
  const submitSucceed = useStoreState(store, "submitSucceed");
  const submitFailed = useStoreState(store, "submitFailed");
  const items = useStoreState(store, "items");
  const defaultValues = useInitialValue(values);

  useEffect(
    () => (resetOnUnmount ? store?.reset : undefined),
    [resetOnUnmount, store],
  );

  useUpdateEffect(() => {
    if (!validateOnChange) return;
    if (values === defaultValues) return;
    void store?.validate();
  }, [validateOnChange, values, defaultValues, store]);

  useEffect(() => {
    if (!resetOnSubmit) return;
    if (!submitSucceed) return;
    store?.reset();
  }, [resetOnSubmit, submitSucceed, store]);

  // Whether a submission from the submit event is still waiting for its result.
  const submittedRef = useRef(false);
  // A failed submission that left no invalid field to focus. The rejected field
  // may mount later.
  const rejectionRef = useRef<Rejection>(null);

  useEffect(() => {
    if (!submitSucceed) return;
    submittedRef.current = false;
    rejectionRef.current = null;
  }, [submitSucceed]);

  useEffect(() => {
    if (!submitFailed) return;
    if (!submittedRef.current) {
      // A later `form.submit()` call ends the wait. So does a return from a
      // hidden `<Activity>`, which runs this effect again.
      rejectionRef.current = null;
      return;
    }
    const { items, errors, submitting } = store.getState();
    const focused = focusFirstInvalidField(items);
    // When submissions overlap, a later one may still reject a mounted field.
    submittedRef.current = !focused && submitting;
    rejectionRef.current = focused
      ? null
      : { errors, mountedNames: addMountedFieldNames(new Set(), items) };
  }, [submitFailed, store]);

  // Focus a rejected field that first mounts after the submission fails.
  // Mounted fields and fields that the submission didn't reject may become
  // invalid in the meantime, but they must not take focus.
  useEffect(() => {
    if (!rejectionRef.current) return;
    const { errors, mountedNames } = rejectionRef.current;
    // Compare names, not ids. Errors are stored by name, radios in a group
    // share one, and React may reuse an input for another field.
    const lateItems = items.filter(
      (item) => !mountedNames.has(item.name) && !!get(errors, item.name),
    );
    addMountedFieldNames(mountedNames, lateItems);
    if (!focusFirstInvalidField(lateItems)) return;
    submittedRef.current = false;
    rejectionRef.current = null;
  }, [items]);

  const onSubmitProp = props.onSubmit;
  // React 19 types submit handlers with SubmitEvent instead of FormEvent.
  type SubmitEvent = Parameters<NonNullable<typeof onSubmitProp>>[0];

  const onSubmit = useEvent((event: SubmitEvent) => {
    onSubmitProp?.(event);
    if (event.defaultPrevented) return;
    event.preventDefault();
    submittedRef.current = autoFocusOnSubmit;
    rejectionRef.current = null;
    void store?.submit();
  });

  const onBlurProp = props.onBlur;

  const onBlur = useEvent((event: FocusEvent<HTMLType>) => {
    onBlurProp?.(event);
    if (event.defaultPrevented) return;
    if (!validateOnBlur) return;
    if (!store) return;
    if (!isField(event.target, store.getState().items)) return;
    void store.validate();
  });

  const onResetProp = props.onReset;

  const onReset = useEvent((event: FormEvent<HTMLType>) => {
    onResetProp?.(event);
    if (event.defaultPrevented) return;
    event.preventDefault();
    store?.reset();
  });

  props = useWrapElement(
    props,
    (element) => (
      <FormScopedContextProvider value={store}>
        {element}
      </FormScopedContextProvider>
    ),
    [store],
  );

  const tagName = useTagName(ref, TagName);

  props = {
    role: tagName !== "form" ? "form" : undefined,
    noValidate: true,
    ...props,
    ref: useMergeRefs(ref, props.ref),
    onSubmit,
    onBlur,
    onReset,
  };

  return props;
});

/**
 * Renders a form element and provides a [form
 * store](https://ariakit.com/reference/use-form-store) to its controls.
 *
 * The form is automatically validated on change and on blur. This behavior can
 * be disabled with the
 * [`validateOnChange`](https://ariakit.com/reference/form#validateonchange) and
 * [`validateOnBlur`](https://ariakit.com/reference/form#validateonblur) props.
 *
 * When the form is submitted with errors, the first invalid field is
 * automatically focused thanks to the
 * [`autoFocusOnSubmit`](https://ariakit.com/reference/form#autofocusonsubmit)
 * prop. If it's successful, the
 * [`resetOnSubmit`](https://ariakit.com/reference/form#resetonsubmit) prop
 * ensures the form is reset to its initial values as defined by the
 * [`defaultValues`](https://ariakit.com/reference/use-form-store#defaultvalues)
 * option on the [store](https://ariakit.com/reference/use-form-store).
 * @see https://ariakit.com/components/form
 * @example
 * ```jsx {5-8}
 * const form = useFormStore({
 *   defaultValues: { username: "johndoe" },
 * });
 *
 * <Form store={form}>
 *   <FormLabel name={form.names.username}>Username</FormLabel>
 *   <FormInput name={form.names.username} />
 * </Form>
 * ```
 */
export const Form = forwardRef(function Form(props: FormProps) {
  const htmlProps = useForm(props);
  return createElement(TagName, htmlProps);
});

export interface FormOptions<_T extends ElementType = TagName> extends Options {
  /**
   * Object returned by the
   * [`useFormStore`](https://ariakit.com/reference/use-form-store) hook. If not
   * provided, the closest
   * [`FormProvider`](https://ariakit.com/reference/form-provider) component's
   * context will be used.
   */
  store?: FormStore;
  /**
   * Determines if the form should invoke the validation callbacks registered
   * with [`useFormValidate`](https://ariakit.com/reference/use-form-validate)
   * when the [`values`](https://ariakit.com/reference/use-form-store#values)
   * change.
   * @default true
   */
  validateOnChange?: boolean;
  /**
   * Determines if the form should invoke the validation callbacks registered
   * with [`useFormValidate`](https://ariakit.com/reference/use-form-validate)
   * when a field loses focus.
   * @default true
   */
  validateOnBlur?: boolean;
  /**
   * Determines if the form state should reset to its
   * [`defaultValues`](https://ariakit.com/reference/use-form-store#defaultvalues)
   * when the [`Form`](https://ariakit.com/reference/form) component is
   * unmounted.
   * @default false
   */
  resetOnUnmount?: boolean;
  /**
   * Determines if the form state should be reset to its
   * [`defaultValues`](https://ariakit.com/reference/use-form-store#defaultvalues)
   * upon successful form submission.
   * @default true
   */
  resetOnSubmit?: boolean;
  /**
   * Determines if the form should automatically focus on the first invalid
   * field when the form is submitted.
   * @default true
   */
  autoFocusOnSubmit?: boolean;
}

export type FormProps<T extends ElementType = TagName> = Props<
  T,
  FormOptions<T>
>;
