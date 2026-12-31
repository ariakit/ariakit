import * as Core from "@ariakit/components/form/form-store";
import type { StringLike } from "@ariakit/components/form/types";
import {
  createStore,
  createStoreProps,
  useStoreState,
} from "@ariakit/solid-store";
import type { BivariantCallback, PickRequired } from "@ariakit/utils";
import { createEffect } from "solid-js";
import type { Accessor } from "solid-js";
import type { CollectionStoreOptions } from "../collection/collection-store.ts";
import { useCollectionStoreProps } from "../collection/collection-store.ts";
import { useFieldState, valueSubscription } from "./__field-state.ts";

export type {
  FormStoreItem,
  FormStoreState,
  FormStoreValues,
} from "@ariakit/components/form/form-store";

type Values = Core.FormStoreValues;
type Callback<T extends Values> = Core.FormStoreCallback<
  Core.FormStoreState<T>
>;

export interface FormCallbackOptions {
  /**
   * Callbacks with a lower order run first. Defaults to 0. Equal orders
   * preserve registration order. Use this when a form-wide callback depends on
   * field callbacks, including ones mounted after the form.
   */
  order?: number;
}

export interface FormStoreFunctions<
  T extends Values = Values,
> extends Core.FormStoreFunctions<T> {
  /** Tracks just this field's value. */
  useValue: <V = any>(name: StringLike | Accessor<StringLike>) => Accessor<V>;
  /** Registers a validator for the lifetime of the current Solid owner. */
  useValidate: (callback: Callback<T>, options?: FormCallbackOptions) => void;
  /**
   * Registers a submit callback for the lifetime of the current Solid owner.
   */
  useSubmit: (callback: Callback<T>, options?: FormCallbackOptions) => void;
}

export interface FormStore<T extends Values = Values>
  extends Core.FormStore<T>, FormStoreFunctions<T> {}

export interface FormStoreOptions<T extends Values = Values>
  extends Core.FormStoreOptions<T>, CollectionStoreOptions<Core.FormStoreItem> {
  setValues?: BivariantCallback<(values: NoInfer<T>) => void>;
  setErrors?: BivariantCallback<
    (errors: Core.FormStoreState<T>["errors"]) => void
  >;
  setTouched?: BivariantCallback<
    (touched: Core.FormStoreState<T>["touched"]) => void
  >;
}

export interface FormStoreProps<T extends Values = Values>
  extends FormStoreOptions<T>, Core.FormStoreProps<T> {}

/** Returns a reactive accessor for a single field, including nested paths. */
export function useFormValue<T = any>(
  store: Core.FormStore,
  name: StringLike | Accessor<StringLike>,
): Accessor<T> {
  return useFieldState(
    () => store,
    () => String(typeof name === "function" ? name() : name),
    valueSubscription,
    (form, key) => form.getValue<T>(key),
  );
}

interface Registration {
  order: number;
  register: () => () => void;
  unregister: () => void;
}

const registrations = new WeakMap<object, Registration[]>();

// Solid can share an owner between nested components in production. Use
// explicit order for dependencies, and keep the core store responsible for
// taking a snapshot and awaiting each callback. Re-register when fields change
// so their native validators run before the user callbacks.
function useFormCallback<T extends Values>(
  store: Core.FormStore<T>,
  method: "onValidate" | "onSubmit",
  callback: Callback<T>,
  options?: FormCallbackOptions,
) {
  const order = options?.order ?? 0;
  const register = () => store[method]((state) => callback(state));
  const items = useStoreState(store, "items");

  createEffect(items, () => {
    const key = store[method];
    const queue = registrations.get(key) ?? [];
    registrations.set(key, queue);

    const entry = { order, register, unregister: register() };
    const index = queue.findIndex((other) => other.order > order);
    if (index < 0) {
      queue.push(entry);
    } else {
      queue.splice(index, 0, entry);
      for (const other of queue.slice(index + 1)) {
        other.unregister();
        other.unregister = other.register();
      }
    }

    return () => {
      entry.unregister();
      queue.splice(queue.indexOf(entry), 1);
      if (!queue.length) {
        registrations.delete(key);
      }
    };
  });
}

/** Registers a callback that can set errors before submission. */
export function useFormValidate<T extends Values = Values>(
  store: Core.FormStore<T>,
  callback: Callback<T>,
  options?: FormCallbackOptions,
) {
  useFormCallback(store, "onValidate", callback, options);
}

/** Registers a callback that runs sequentially after successful validation. */
export function useFormSubmit<T extends Values = Values>(
  store: Core.FormStore<T>,
  callback: Callback<T>,
  options?: FormCallbackOptions,
) {
  useFormCallback(store, "onSubmit", callback, options);
}

export function useFormStoreProps<S extends Core.FormStore>(
  store: S,
  props: FormStoreProps,
) {
  useCollectionStoreProps(store, props);
  createStoreProps(store, props, "values", "setValues");
  createStoreProps(store, props, "errors", "setErrors");
  createStoreProps(store, props, "touched", "setTouched");

  return {
    ...store,
    useValue: <V = any>(name: StringLike | Accessor<StringLike>) =>
      useFormValue<V>(store, name),
    useValidate: (callback: Callback<Values>, options?: FormCallbackOptions) =>
      useFormValidate(store, callback, options),
    useSubmit: (callback: Callback<Values>, options?: FormCallbackOptions) =>
      useFormSubmit(store, callback, options),
  };
}

/** Creates a form store owned by the current Solid scope. */
export function createFormStore<T extends Values = Values>(
  props: PickRequired<
    FormStoreProps<T>,
    | "values"
    | "defaultValues"
    | "errors"
    | "defaultErrors"
    | "touched"
    | "defaultTouched"
  >,
): FormStore<T>;
export function createFormStore<T extends Values = Values>(
  props?: FormStoreProps<T>,
): FormStore<T>;
export function createFormStore(props: FormStoreProps = {}): FormStore {
  const store = createStore(Core.createFormStore, props);
  return useFormStoreProps(store, props);
}

export const useFormStore = createFormStore;
