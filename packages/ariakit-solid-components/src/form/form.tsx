import { get } from "@ariakit/components/form/form-store";
import { useStoreState } from "@ariakit/solid-store";
import {
  callEvent,
  createInstance,
  createMergedRef,
} from "@ariakit/solid-utils";
import type { Options, Props, WrapInstance } from "@ariakit/solid-utils";
import { isTextField, sortBasedOnDOMPosition } from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { createEffect, createSignal, merge, omit, untrack } from "solid-js";
import { callFocusEvent } from "../composite/utils.ts";
import { FormScopedContextProvider, useFormSource } from "./form-context.tsx";
import type { FormStore, FormStoreState } from "./form-store.ts";

const TagName = "form";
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

function isField(element: Element, items: FormStoreState["items"]) {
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

/** Returns live props for a form, including validation and submission. */
export function useForm<T extends ValidComponent = TagName>(
  props?: FormProps<T>,
): Props<T>;
export function useForm(props: FormProps = {}) {
  const store = useFormSource(props, "Form");
  const [element, setElement] = createSignal<HTMLType>();
  const ref = createMergedRef(props, setElement);
  const values = useStoreState(store, "values");
  const items = useStoreState(store, "items");
  const succeeded = useStoreState(store, "submitSucceed");
  const failed = useStoreState(store, "submitFailed");
  let submitted = false;
  let rejection: Rejection | undefined;

  createEffect(store, (form) => {
    submitted = false;
    rejection = undefined;

    return () => {
      if (props.resetOnUnmount) {
        form.reset();
      }
    };
  });

  const initial = untrack(values);

  createEffect(
    () => props.validateOnChange !== false && values(),
    (current) => {
      if (current && current !== initial) {
        void store().validate();
      }
    },
  );

  createEffect(succeeded, (count) => {
    if (!count) return;
    submitted = false;
    rejection = undefined;
    if (props.resetOnSubmit !== false) {
      store().reset();
    }
  });

  createEffect(failed, (count) => {
    if (!count || !submitted) {
      rejection = undefined;
      return;
    }

    const { items, errors, submitting } = store().getState();
    const focused = focusFirstInvalidField(items);

    // A later overlapping submission can still reject a mounted field.
    submitted = !focused && submitting;
    rejection = focused
      ? undefined
      : {
          errors,
          mountedNames: addMountedFieldNames(new Set(), items),
        };
  });

  createEffect(items, (current) => {
    if (!rejection) return;
    // Only a field rejected by this submission and absent at the time can claim
    // focus. A group of radio buttons shares a single name.
    const { errors, mountedNames } = rejection;
    const late = current.filter(
      (item) => !mountedNames.has(item.name) && !!get(errors, item.name),
    );
    addMountedFieldNames(mountedNames, late);
    if (!focusFirstInvalidField(late)) return;

    submitted = false;
    rejection = undefined;
  });

  const onSubmit: JSX.EventHandler<HTMLType, SubmitEvent> = (event) => {
    callEvent(props.onSubmit, event);
    if (event.defaultPrevented) return;

    event.preventDefault();
    submitted = props.autoFocusOnSubmit !== false;
    rejection = undefined;
    void store().submit();
  };

  const onFocusOut: JSX.FocusEventHandler<HTMLType, FocusEvent> = (event) => {
    callEvent(props.onFocusOut, event);
    if (callFocusEvent(props.onBlur, event)) return;
    if (props.validateOnBlur === false) return;

    const form = store();
    if (isField(event.target, form.getState().items)) {
      void form.validate();
    }
  };

  const onReset: JSX.EventHandler<HTMLType, Event> = (event) => {
    callEvent(props.onReset, event);
    if (event.defaultPrevented) return;

    event.preventDefault();
    submitted = false;
    rejection = undefined;
    store().reset();
  };

  const wrapInstance: WrapInstance = (render) => (
    <FormScopedContextProvider value={store()}>
      {props.wrapInstance ? props.wrapInstance(render) : render()}
    </FormScopedContextProvider>
  );

  return merge(
    omit(
      props,
      "store",
      "validateOnChange",
      "validateOnBlur",
      "resetOnUnmount",
      "resetOnSubmit",
      "autoFocusOnSubmit",
      "onBlur",
    ),
    {
      get role() {
        return (
          props.role ??
          ((element()?.localName ?? TagName) === TagName ? undefined : "form")
        );
      },
      get novalidate() {
        return props.novalidate ?? true;
      },
      get ref() {
        return ref();
      },
      onSubmit,
      onFocusOut,
      onReset,
      wrapInstance,
    },
  );
}

/** Renders a form that shares its store with descendant controls. */
export function Form<T extends ValidComponent = TagName>(props: FormProps<T>) {
  return createInstance(TagName, useForm(props as FormProps));
}

export interface FormOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {
  /** Defaults to the closest FormProvider's store. */
  store?: FormStore;
  /** Validate when values change. Defaults to true. */
  validateOnChange?: boolean;
  /** Validate when a registered control loses focus. Defaults to true. */
  validateOnBlur?: boolean;
  /** Restore the initial state on unmount. Defaults to false. */
  resetOnUnmount?: boolean;
  /**
   * Restore the initial state after a successful submission. Defaults to true.
   */
  resetOnSubmit?: boolean;
  /** Focus the first invalid control on failed submission. Defaults to true. */
  autoFocusOnSubmit?: boolean;
}

export type FormProps<T extends ValidComponent = TagName> = Props<
  T,
  FormOptions<T>
>;
