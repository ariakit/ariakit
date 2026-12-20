import {
  createStore,
  init,
  setup,
  subscribe,
  sync,
  throwOnConflictingProps,
} from "@ariakit/store";
import type { Store, StoreOptions, StoreProps } from "@ariakit/store";
import { applyState, defaultValue, isObject } from "@ariakit/utils";
import type {
  AnyObject,
  PickRequired,
  SetState,
  SetStateAction,
} from "@ariakit/utils";
import type {
  CollectionStoreFunctions,
  CollectionStoreItem,
  CollectionStoreOptions,
  CollectionStoreState,
} from "../collection/collection-store.ts";
import { createCollectionStore } from "../collection/collection-store.ts";
import type { DeepMap, DeepPartial, Names, StringLike } from "./types.ts";

type ErrorMessage = string | undefined | null;
type PathSegment = string | number;
const maxArrayIndex = 2 ** 32 - 2;

function getPath(path: StringLike | unknown[]) {
  if (!Array.isArray(path)) {
    return String(path).split(".");
  }
  return path.map((key) => {
    if (typeof key === "number") return key;
    return String(key);
  });
}

function isPrototypePathSegment(key: PathSegment) {
  if (key === "__proto__") return true;
  if (key === "constructor") return true;
  return false;
}

function nextFrame() {
  return new Promise<void>((resolve) => {
    // Browsers pause `requestAnimationFrame` in hidden documents, which would
    // stall `validate()`/`submit()` until the tab becomes visible again. Race
    // it against a timeout so a hidden document still makes progress; in a
    // visible document the frame wins first, preserving the "after the next
    // render" timing.
    const timeoutId = setTimeout(resolve, 100);
    requestAnimationFrame(() => {
      clearTimeout(timeoutId);
      resolve();
    });
  });
}

// Restoring a nested value copies its parent objects and arrays. Compare those
// containers by their fields, but keep opaque values like files by reference.
function sameValues(
  a: unknown,
  b: unknown,
  visited?: Map<object, Set<object>>,
): boolean {
  if (Object.is(a, b)) return true;
  if (!isObject(a) || !isObject(b)) return false;
  const prototype = Object.getPrototypeOf(a);
  if (prototype !== Object.getPrototypeOf(b)) return false;
  if (Array.isArray(a)) {
    if (a.length !== b.length) return false;
  } else if (prototype !== Object.prototype && prototype !== null) {
    return false;
  }
  // A pair can recur through a shared or circular reference.
  visited ??= new Map();
  const matches = visited.get(a);
  if (matches?.has(b)) return true;
  if (matches) {
    matches.add(b);
  } else {
    visited.set(a, new Set([b]));
  }
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  for (const key of keys) {
    if (!Object.hasOwn(b, key)) return false;
    if (!sameValues(a[key], b[key], visited)) return false;
  }
  return true;
}

export function hasMessages(object: FormStoreValues): boolean {
  return hasMatchingErrors(object);
}

// After an await, a write to shared errors doesn't identify the callback. Keep
// errors on fields that still match the values we validated.
function hasMatchingErrors(
  object: FormStoreValues,
  values?: FormStoreValues,
  otherValues?: FormStoreValues,
): boolean {
  const keys = Object.keys(object);
  for (const key of keys) {
    if (isPrototypePathSegment(key)) continue;
    const error = object[key];
    if (!error) continue;
    const value = values?.[key];
    const otherValue = otherValues?.[key];
    if (isObject(error)) {
      if (hasMatchingErrors(error, value, otherValue)) return true;
      continue;
    }
    if (sameValues(value, otherValue)) return true;
  }
  return false;
}

export function get<T>(
  values: FormStoreValues,
  path: StringLike | Array<string | number>,
  defaultValue?: T,
): T {
  const pathKeys = getPath(path);
  return getPathValue(values, pathKeys, defaultValue);
}

function getPathValue<T>(
  values: FormStoreValues,
  path: PathSegment[],
  defaultValue?: T,
): T {
  const [key, ...rest] = path;
  if (key == null || !values || isPrototypePathSegment(key)) {
    return defaultValue as T;
  }
  if (!rest.length) {
    return values[key] ?? defaultValue;
  }
  return getPathValue(values[key], rest, defaultValue);
}

function isArrayIndex(key: PathSegment) {
  if (typeof key !== "string" && typeof key !== "number") return false;
  const stringKey = String(key);
  const index = Number(stringKey);
  return (
    Number.isInteger(index) &&
    index >= 0 &&
    index <= maxArrayIndex &&
    String(index) === stringKey
  );
}

// Returns the existing nested value if it is an array or object, otherwise
// creates a new container based on whether the next key is an array index.
function getOrCreateNested(nestedValues: unknown, nextKey: PathSegment) {
  if (Array.isArray(nestedValues) || isObject(nestedValues)) {
    return nestedValues;
  }
  return isArrayIndex(nextKey) ? [] : {};
}

function setObjectValue<T extends FormStoreValues | unknown[]>(
  values: T,
  key: keyof T,
  value: unknown,
) {
  const result = {} as T;
  if (values) {
    const keys = Object.keys(values);
    for (const propertyKey of keys) {
      if (isPrototypePathSegment(propertyKey)) continue;
      result[propertyKey as keyof T] = values[propertyKey as keyof T];
    }
  }
  result[key] = value as T[keyof T];
  return result;
}

function set<T extends FormStoreValues | unknown[]>(
  values: T,
  path: StringLike | Array<string | number>,
  value: unknown,
): T {
  const pathKeys = getPath(path);
  if (pathKeys.some(isPrototypePathSegment)) return values;
  return setPath(values, pathKeys, value);
}

function setPath<T extends FormStoreValues | unknown[]>(
  values: T,
  path: PathSegment[],
  value: unknown,
): T {
  const [k, ...rest] = path;
  if (k == null) return values;
  const key = k as keyof T;
  const isArrayIndexKey = isArrayIndex(k);
  const nextValues = isArrayIndexKey ? values || [] : values || {};
  const nestedValues = nextValues[key];
  const nextKey = rest[0];
  const result =
    rest.length && nextKey != null
      ? setPath(getOrCreateNested(nestedValues, nextKey), rest, value)
      : value;
  if (isArrayIndexKey) {
    const index = Number(key);
    if (values && Array.isArray(values)) {
      const copy = [...values];
      copy[index] = result;
      return copy as T;
    }
    const nextValues = [] as unknown as T;
    nextValues[index as keyof T] = result as T[keyof T];
    return nextValues;
  }
  return setObjectValue(values, key, result);
}

function setAll<T extends FormStoreValues, V>(values: T, value: V) {
  const result = {} as FormStoreValues;
  const keys = Object.keys(values);
  for (const key of keys) {
    if (isPrototypePathSegment(key)) continue;
    const currentValue = values[key];
    if (Array.isArray(currentValue)) {
      result[key] = currentValue.map((v) => {
        if (isObject(v)) {
          return setAll(v, value);
        }
        return value;
      });
    } else if (isObject(currentValue)) {
      result[key] = setAll(currentValue, value);
    } else {
      result[key] = value;
    }
  }
  return result as DeepMap<T, V>;
}

function getNameHandler(cache: FormStoreValues, prevKeys: string[] = []) {
  const handler: ProxyHandler<FormStoreValues> = {
    get(target, key) {
      if (typeof key === "symbol") {
        // Support string coercion through `Symbol.toPrimitive`, but resolve
        // every other symbol to `undefined` like a plain object would. Joining
        // the key path below would otherwise throw "Cannot convert a Symbol
        // value to a string" for probes such as `Symbol.iterator` (used when
        // rendering a name as a React child) or `Symbol.toStringTag`.
        if (key === Symbol.toPrimitive) {
          return () => prevKeys.join(".");
        }
        return undefined;
      }
      if (key === "toString") {
        return () => prevKeys.join(".");
      }
      if (key === "valueOf") {
        return () => prevKeys.join(".");
      }
      const nextKeys = [...prevKeys, key];
      const nextKey = nextKeys.join(".");
      if (cache[nextKey]) {
        return cache[nextKey];
      }
      const nextProxy = new Proxy(target, getNameHandler(cache, nextKeys));
      cache[nextKey] = nextProxy;
      return nextProxy;
    },
  };
  return handler;
}

interface ErrorReport {
  errors: FormStoreValues;
  values: FormStoreValues;
  source?: symbol;
}

type ErrorListener = (report?: ErrorReport) => void;

interface PendingCalls {
  validations: number;
  submissions: number;
  reporter?: {
    id?: symbol;
    store: Store<FormStoreState>;
    errors?: unknown;
    syncing?: boolean;
  };
  lastReport?: ErrorReport;
}

function getStoreCallbacks(
  store?: Store & {
    __unstableCallbacks?: Store<{
      validate: FormStoreCallback[];
      submit: FormStoreCallback[];
      errorListeners?: Set<ErrorListener>;
      pending?: PendingCalls;
    }>;
  },
) {
  return store?.__unstableCallbacks;
}

function createNames() {
  const cache = Object.create(null);
  return new Proxy(Object.create(null), getNameHandler(cache));
}

/**
 * Creates a form store.
 */
export function createFormStore<T extends FormStoreValues = FormStoreValues>(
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

export function createFormStore(props: FormStoreProps): FormStore;

export function createFormStore(props: FormStoreProps = {}): FormStore {
  throwOnConflictingProps(props, props.store);

  const syncState = props.store?.getState();
  const collection = createCollectionStore(props);

  const values = defaultValue(
    props.values,
    syncState?.values,
    props.defaultValues,
    {},
  );

  const errors = defaultValue(
    props.errors,
    syncState?.errors,
    props.defaultErrors,
    {},
  );

  const touched = defaultValue(
    props.touched,
    syncState?.touched,
    props.defaultTouched,
    {},
  );

  const initialState: FormStoreState = {
    ...collection.getState(),
    values,
    errors,
    touched,
    validating: defaultValue(syncState?.validating, false),
    submitting: defaultValue(syncState?.submitting, false),
    submitSucceed: defaultValue(syncState?.submitSucceed, 0),
    submitFailed: defaultValue(syncState?.submitFailed, 0),
    valid: !hasMessages(errors),
  };
  const form = createStore(initialState, collection, props.store);

  const syncCallbacks = getStoreCallbacks(props.store);
  const syncCallbacksState = syncCallbacks?.getState();
  const localListeners = new Set<ErrorListener>();
  const parentListeners = syncCallbacksState?.errorListeners;

  const callbacksInitialState = {
    validate: syncCallbacksState?.validate || [],
    submit: syncCallbacksState?.submit || [],
    errorListeners: parentListeners ?? localListeners,
    // Count overlapping validate() and submit() calls so each pending flag is
    // only cleared after the last call settles, including calls that started
    // before reset() or on a composed store. Composed stores share this object
    // by reference rather than through state sync, so the counts stay correct
    // even after a composed store is torn down while its call is pending. See
    // https://github.com/ariakit/ariakit/issues/7893
    pending: syncCallbacksState?.pending ?? { validations: 0, submissions: 0 },
  };

  const callbacks = createStore(callbacksInitialState, syncCallbacks);
  const { pending } = callbacksInitialState;
  let errorListeners = localListeners;

  setup(form, () => init(callbacks));

  // Forward parent reports only while the composed form syncs its errors. A
  // validation can outlive that connection and still receive local writes.
  if (parentListeners) {
    setup(form, () => {
      const forward: ErrorListener = (report) => {
        localListeners.forEach((notify) => notify(report));
      };
      errorListeners = parentListeners;
      parentListeners.add(forward);
      return () => {
        parentListeners.delete(forward);
        errorListeners = localListeners;
      };
    });
  }

  setup(form, () =>
    sync(form, ["validating", "errors"], (state) => {
      if (state.validating) return;
      form.setState("valid", !hasMessages(state.errors));
    }),
  );

  // Identify synchronous writes even if values change between callbacks.
  // Restore the outer validation if a callback starts another one.
  const runValidation = (id: symbol, callback: FormStoreCallback) => {
    const previous = pending.reporter;
    pending.reporter = { id, store: form };
    try {
      return callback(form.getState());
    } finally {
      pending.reporter = previous;
    }
  };

  const notifyErrors = () => {
    if (!pending.validations) return;
    if (!errorListeners.size) return;
    const state = form.getState();
    const { errors } = state;
    // Reapplying an old prop or keeping another field's error doesn't report a
    // new rejection. Preserve the previous report for a later blur, or account
    // for its replacement if the checks already overlap.
    const current = pending.reporter;
    const syncing = current?.syncing && current.errors === errors;
    // A detached child can clear a second field. The parent echoes the
    // remaining errors for its own values.
    if (syncing && !parentListeners && pending.lastReport?.errors === errors) {
      pending.lastReport = { errors, values: state.values };
    }
    if (syncing && pending.validations === 1) return;
    let report: ErrorReport | undefined;
    if (!syncing && hasMessages(errors)) {
      // Read the validating store's values after any normalization.
      report = {
        errors,
        values: current?.store.getState().values ?? state.values,
        source: current?.id,
      };
    }
    // The parent's controlled prop echoes this update for the parent's values,
    // even if a detached child reported it for different values. Explicit
    // clears retire the update even when the setter won't run.
    if (!syncing && !parentListeners) {
      pending.lastReport = report && { errors, values: state.values };
    }
    errorListeners.forEach((notify) => notify(report));
  };

  // Observe errors before an application listener can edit values and retry.
  // Composed forms share the root listener so each change is processed once.
  subscribe(form, ["errors"], ({ errors }) => {
    if (errorListeners === localListeners) {
      notifyErrors();
    }
    // A listener on any store can independently report the same error, even
    // with the exact same object.
    if (pending.reporter?.errors === errors) {
      pending.reporter = undefined;
    }
  });

  const validate = async () => {
    // Another validation can replace errors before this one finishes.
    // Distinguish a rejection of these values from one for a temporary edit.
    // https://github.com/ariakit/ariakit/issues/8900
    const id = Symbol();
    const { values } = form.getState();
    let previous: ErrorReport | undefined;
    let rejected = false;
    let rejectedEdit = false;
    const onErrors: ErrorListener = (report) => {
      if (rejected) return;
      const overlapping = pending.validations > 1;
      if (previous && (overlapping || report)) {
        // Another validation can reject a different set of values. Our own
        // later callbacks can also run after the user edits a field.
        const matches =
          previous.source && previous.source !== id
            ? sameValues(previous.values, values)
            : hasMatchingErrors(previous.errors, previous.values, values);
        // Before blur starts, a later validator can replace a rejection of the
        // original value with one for an edit. Keep the original until the
        // errors are cleared.
        if (!overlapping && matches) return;
        if (matches) {
          rejected = true;
        } else if (overlapping) {
          rejectedEdit = true;
        }
      }
      previous = report;
    };
    localListeners.add(onErrors);
    pending.validations += 1;
    try {
      form.setState("validating", true);
      form.setState("errors", {});
      const validateCallbacks = callbacks.getState().validate;
      // Run all the validation callbacks sequentially so they run in a
      // predictable order. See https://github.com/ariakit/ariakit/issues/2282
      for (const callback of validateCallbacks) {
        await runValidation(id, callback);
      }
      // Wait for the next frame to allow the errors to be set on the state.
      await nextFrame();
      if (rejected) return false;
      const state = form.getState();
      // Submit callbacks receive the current values. After a rejected edit,
      // this validation can still accept its original values if restored.
      if (rejectedEdit && !sameValues(state.values, values)) return false;
      return !hasMessages(state.errors);
    } finally {
      localListeners.delete(onErrors);
      pending.validations -= 1;
      if (!pending.validations) {
        pending.lastReport = undefined;
        form.setState("validating", false);
      }
    }
  };

  const setState: FormStore["setState"] = (key, value) => {
    if (key !== "errors") {
      return form.setState(key, value);
    }
    const previous = pending.reporter;
    try {
      form.setState(key, (errors) => {
        const next = applyState(value, errors);
        // Follow this update through parent stores. A detached child can still
        // write to its parent after an await.
        if (
          previous ||
          (parentListeners && errorListeners === localListeners)
        ) {
          pending.reporter = { store: form, ...previous, errors: next };
        }
        // Repeated errors still count when the store skips the notification.
        if (next === errors) {
          notifyErrors();
        }
        return next;
      });
    } finally {
      pending.reporter = previous;
    }
  };

  const syncErrors = (value: FormStoreState["errors"], changed = false) => {
    // A changed prop can echo the store's latest report. Reusing the same error
    // after an edit or a clear is a new rejection.
    if (changed) {
      const last = pending.lastReport;
      if (value !== last?.errors || last.values !== form.getState().values) {
        return setState("errors", value);
      }
      pending.lastReport = undefined;
    }
    // Identify just this update. A listener may report new errors in response.
    const previous = pending.reporter;
    pending.reporter = { store: form, errors: value, syncing: true };
    try {
      form.setState("errors", value);
    } finally {
      pending.reporter = previous;
    }
  };

  return {
    ...collection,
    ...form,
    setState,
    names: createNames(),

    setValues: (values) => form.setState("values", values),
    getValue: (name) => get(form.getState().values, name),
    setValue: (name, value) =>
      form.setState("values", (values) => {
        const prevValue = get(values, name);
        const nextValue = applyState(value, prevValue);
        if (nextValue === prevValue) return values;
        return set(values, name, nextValue);
      }),
    pushValue: (name, value) =>
      form.setState("values", (values) => {
        const array = get(values, name, [] as unknown[]);
        return set(values, name, [...array, value]);
      }),
    removeValue: (name, index) =>
      form.setState("values", (values) => {
        const array = get(values, name, [] as unknown[]);
        if (!isArrayIndex(index)) return values;
        if (index >= array.length) return values;
        return set(values, name, [
          ...array.slice(0, index),
          null,
          ...array.slice(index + 1),
        ]);
      }),

    setErrors: (errors) => setState("errors", errors),
    getError: (name) => get(form.getState().errors, name),
    setError: (name, error) => {
      const { errors } = form.getState();
      const prevError = get(errors, name);
      const nextError = applyState(error, prevError);
      if (nextError === prevError) {
        if (nextError) {
          notifyErrors();
        }
        return;
      }
      const next = set(errors, name, nextError);
      // Clearing one field doesn't claim the other fields' errors, even when a
      // controlled form passes the updated object back.
      if (!nextError && pending.validations && hasMessages(next)) {
        pending.lastReport = { errors: next, values: form.getState().values };
        return syncErrors(next);
      }
      setState("errors", next);
    },

    setTouched: (touched) => form.setState("touched", touched),
    getFieldTouched: (name) => !!get(form.getState().touched, name),
    setFieldTouched: (name, value) =>
      form.setState("touched", (touched) => {
        const prevValue = get(touched, name);
        const nextValue = applyState(value, prevValue);
        if (nextValue === prevValue) return touched;
        return set(touched, name, nextValue);
      }),

    onValidate: (callback) => {
      callbacks.setState("validate", (callbacks) => [...callbacks, callback]);
      return () => {
        callbacks.setState("validate", (callbacks) =>
          callbacks.filter((c) => c !== callback),
        );
      };
    },
    validate,

    onSubmit: (callback) => {
      callbacks.setState("submit", (callbacks) => [...callbacks, callback]);
      return () => {
        callbacks.setState("submit", (callbacks) =>
          callbacks.filter((c) => c !== callback),
        );
      };
    },
    submit: async () => {
      pending.submissions += 1;
      try {
        form.setState("submitting", true);
        form.setState("touched", setAll(form.getState().values, true));
        if (await validate()) {
          const submitCallbacks = callbacks.getState().submit;
          // Run all the submit callbacks sequentially so they run in a
          // predictable order. See
          // https://github.com/ariakit/ariakit/issues/2282
          for (const callback of submitCallbacks) {
            await callback(form.getState());
          }
          // Wait for the next frame to allow the errors to be set on the state.
          await nextFrame();
          if (!hasMessages(form.getState().errors)) {
            form.setState("submitSucceed", (count) => count + 1);
            return true;
          }
        }
        form.setState("submitFailed", (count) => count + 1);
        return false;
      } catch (error) {
        form.setState("submitFailed", (count) => count + 1);
        throw error;
      } finally {
        pending.submissions -= 1;
        if (!pending.submissions) {
          form.setState("submitting", false);
        }
      }
    },

    reset: () => {
      form.setState("values", values);
      form.setState("errors", errors);
      form.setState("touched", touched);
      // Calls still in progress keep their pending flags. For example, Form
      // resets after the first successful submission while an autosave runs.
      form.setState("validating", pending.validations > 0);
      form.setState("submitting", pending.submissions > 0);
      form.setState("submitSucceed", 0);
      form.setState("submitFailed", 0);
      form.setState("valid", !hasMessages(errors));
    },

    // @ts-expect-error Internal
    __unstableCallbacks: callbacks,
    __unstableSyncErrors: syncErrors,
  };
}

export type FormStoreCallback<T extends FormStoreState = FormStoreState> = (
  state: T,
) => void | Promise<void>;

export type FormStoreValues = AnyObject;

export interface FormStoreItem extends CollectionStoreItem {
  type: "field" | "label" | "description" | "error" | "button";
  name: string;
}

export interface FormStoreState<
  T extends FormStoreValues = FormStoreValues,
> extends CollectionStoreState<FormStoreItem> {
  /**
   * Form values.
   *
   * Live examples:
   * - [FormRadio](https://ariakit.com/examples/form-radio)
   * - [FormSelect](https://ariakit.com/examples/form-select)
   * @default {}
   */
  values: T;
  /**
   * Form errors.
   */
  errors: DeepPartial<DeepMap<T, ErrorMessage>>;
  /**
   * The touched state of the form.
   */
  touched: DeepPartial<DeepMap<T, boolean>>;
  /**
   * Whether the form is valid.
   */
  valid: boolean;
  /**
   * Whether the form is validating.
   */
  validating: boolean;
  /**
   * Whether the form is submitting.
   */
  submitting: boolean;
  /**
   * The number of times
   * [`submit`](https://ariakit.com/reference/use-form-store#submit) has been
   * called with a successful response.
   */
  submitSucceed: number;
  /**
   * The number of times
   * [`submit`](https://ariakit.com/reference/use-form-store#submit) has been
   * called with an error response.
   */
  submitFailed: number;
}

export interface FormStoreFunctions<
  T extends FormStoreValues = FormStoreValues,
> extends CollectionStoreFunctions<FormStoreItem> {
  /**
   * An object containing the names of the form fields for type safety.
   *
   * Live examples:
   * - [FormRadio](https://ariakit.com/examples/form-radio)
   * - [FormSelect](https://ariakit.com/examples/form-select)
   * @example
   * store.names.name; // "name"
   * store.names.name.first; // "name.first"
   * store.names.name.last; // "name.last"
   */
  names: Names<T>;
  /**
   * Sets the [`values`](https://ariakit.com/reference/form-provider#values)
   * state.
   * @example
   * store.setValues({ name: "John" });
   * store.setValues((values) => ({ ...values, name: "John" }));
   */
  setValues: SetState<FormStoreState<T>["values"]>;
  /**
   * Retrieves a field value.
   *
   * Live examples:
   * - [FormRadio](https://ariakit.com/examples/form-radio)
   * @example
   * const nameValue = store.getValue("name");
   * // Can also use store.names for type-safety.
   * const emailValue = store.getValue(store.names.email);
   */
  // oxlint-disable-next-line no-unnecessary-type-parameters
  getValue: <T = any>(name: StringLike) => T;
  /**
   * Sets a field value.
   *
   * Live examples:
   * - [FormSelect](https://ariakit.com/examples/form-select)
   * @example
   * store.setValue("name", "John");
   * store.setValue("name", (value) => value + " Doe");
   * // Can also use store.names for type-safety.
   * store.setValue(store.names.name, "John");
   */
  setValue: <T>(name: StringLike, value: SetStateAction<T>) => void;
  /**
   * Pushes a value to an array field.
   * @example
   * store.pushValue("tags", "new tag");
   * store.pushValue("tags", { id: 1, name: "new tag" });
   * // Can also use store.names for type-safety.
   * store.pushValue(store.names.tags, "new tag");
   */
  // oxlint-disable-next-line no-unnecessary-type-parameters
  pushValue: <T>(name: StringLike, value: T) => void;
  /**
   * Removes a value from an array field.
   *
   * The array length is preserved: the removed index is replaced with `null` so
   * indices stay stable for field keys, touched state, errors, and
   * [`FormRemove`](https://ariakit.com/reference/form-remove) focus handling.
   * Filter out `null` values before submitting if your payload should omit
   * removed items.
   *
   * An index outside the array is ignored.
   * @example
   * store.removeValue("tags", 0);
   * store.removeValue("tags", 1);
   * // Can also use store.names for type-safety.
   * store.removeValue(store.names.tags, 0);
   */
  removeValue: (name: StringLike, index: number) => void;
  /**
   * Sets the [`errors`](https://ariakit.com/reference/form-provider#errors)
   * state.
   * @example
   * store.setErrors({ name: "Name is required" });
   * store.setErrors((errors) => ({ ...errors, name: "Name is required" }));
   */
  setErrors: SetState<FormStoreState<T>["errors"]>;
  /**
   * Retrieves a field error.
   * @example
   * const nameError = store.getError("name");
   * // Can also use store.names for type-safety.
   * const emailError = store.getError(store.names.email);
   */
  getError: (name: StringLike) => ErrorMessage;
  /**
   * Sets a field error.
   *
   * Live examples:
   * - [FormRadio](https://ariakit.com/examples/form-radio)
   * @example
   * store.setError("name", "Name is required");
   * store.setError("name", (error) => error + "!");
   * // Can also use store.names for type-safety.
   * store.setError(store.names.name, "Name is required");
   */
  setError: (name: StringLike, error: SetStateAction<ErrorMessage>) => void;
  /**
   * Sets the [`touched`](https://ariakit.com/reference/form-provider#touched)
   * state.
   * @example
   * store.setTouched({ name: true });
   * store.setTouched((touched) => ({ ...touched, name: true }));
   */
  setTouched: SetState<FormStoreState<T>["touched"]>;
  /**
   * Retrieves a field touched state.
   * @example
   * const nameTouched = store.getFieldTouched("name");
   * // Can also use store.names for type-safety.
   * const emailTouched = store.getFieldTouched(store.names.email);
   */
  getFieldTouched: (name: StringLike) => boolean;
  /**
   * Sets a field touched state.
   * @example
   * store.setFieldTouched("name", true);
   * store.setFieldTouched("name", (value) => !value);
   * // Can also use store.names for type-safety.
   * store.setFieldTouched(store.names.name, true);
   */
  setFieldTouched: (name: StringLike, value: SetStateAction<boolean>) => void;
  /**
   * Function that accepts a callback that will be used to validate the form
   * when [`validate`](https://ariakit.com/reference/use-form-store#validate) is
   * called. It returns a cleanup function that will remove the callback.
   * @example
   * const cleanup = store.onValidate(async (state) => {
   *   const errors = await api.validate(state.values);
   *   if (errors) {
   *     store.setErrors(errors);
   *   }
   * });
   */
  onValidate: (callback: FormStoreCallback<FormStoreState<T>>) => () => void;
  /**
   * Function that accepts a callback that will be used to submit the form when
   * [`submit`](https://ariakit.com/reference/use-form-store#submit) is called.
   * It returns a cleanup function that will remove the callback.
   * @param callback The callback function.
   * @example
   * const cleanup = store.onSubmit(async (state) => {
   *   try {
   *     await api.submit(state.values);
   *   } catch (errors) {
   *     store.setErrors(errors);
   *   }
   * });
   */
  onSubmit: (callback: FormStoreCallback<FormStoreState<T>>) => () => void;
  /**
   * Validates the form.
   * @example
   * if (await store.validate()) {
   *  // Form is valid.
   * }
   */
  validate: () => Promise<boolean>;
  /**
   * Submits the form. This also triggers validation.
   * @example
   * if (await form.submit()) {
   *   // Form is submitted.
   * }
   */
  submit: () => Promise<boolean>;
  /**
   * Resets the form to its default values.
   */
  reset: () => void;
}

export interface FormStoreOptions<T extends FormStoreValues = FormStoreValues>
  extends
    CollectionStoreOptions<FormStoreItem>,
    StoreOptions<FormStoreState<T>, "values" | "errors" | "touched"> {
  /**
   * The default values of the form.
   * @default {}
   */
  defaultValues?: FormStoreState<T>["values"];
  /**
   * The default errors of the form.
   */
  defaultErrors?: FormStoreState<T>["errors"];
  /**
   * The default touched state of the form.
   */
  defaultTouched?: FormStoreState<T>["touched"];
}

export interface FormStoreProps<T extends FormStoreValues = FormStoreValues>
  extends FormStoreOptions<T>, StoreProps<FormStoreState<T>> {}

export interface FormStore<T extends FormStoreValues = FormStoreValues>
  extends FormStoreFunctions<T>, Store<FormStoreState<T>> {}
