import { get } from "@ariakit/components/form/form-store";
import { subscribe } from "@ariakit/store";
import { useCallback } from "react";
import { useSyncExternalStore } from "use-sync-external-store/shim";
import type { FormStore, FormStoreState } from "./form-store.ts";

type FieldStateKey = "values" | "errors" | "touched";
type FieldFormStore = Omit<FormStore, "useValue" | "useValidate" | "useSubmit">;

interface Field {
  path: string[];
  value: unknown;
  listeners: Set<() => void>;
}

interface FieldRegistry {
  subscribe: (name: string, listener: () => void) => () => void;
}

const registries = new WeakMap<
  FieldFormStore,
  Partial<Record<FieldStateKey, FieldRegistry>>
>();

function createFieldRegistry(
  form: FieldFormStore,
  key: FieldStateKey,
): FieldRegistry {
  const fields = new Map<string, Field>();
  let unsubscribe: (() => void) | undefined;
  let lastState: unknown;

  const getState = () => form.getState()[key];
  const getFieldValue = (path: string[]) => get<unknown>(getState(), path);

  const notifyFields = (
    _: unknown,
    prevState: Pick<FormStoreState, FieldStateKey>,
  ) => {
    // A listener that ran before this one can change the form again, and the
    // components may have rendered the state in between. The fields can't tell
    // that they missed it, so notify all of them.
    const missedState = prevState[key] !== lastState;
    lastState = getState();
    const changedFields: Field[] = [];
    for (const field of fields.values()) {
      const value = getFieldValue(field.path);
      if (Object.is(value, field.value) && !missedState) continue;
      field.value = value;
      changedFields.push(field);
    }
    // React 17 renders inside the listener, and that render can change the form
    // again, so update every field before the first listener runs.
    for (const field of changedFields) {
      for (const listener of field.listeners) {
        listener();
      }
    }
  };

  return {
    subscribe: (name, listener) => {
      if (!unsubscribe) {
        lastState = getState();
        unsubscribe = subscribe(form, [key], notifyFields);
      }
      let field = fields.get(name);
      if (!field) {
        const path = name.split(".");
        field = { path, value: getFieldValue(path), listeners: new Set() };
        fields.set(name, field);
      }
      const { listeners } = field;
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size) return;
        fields.delete(name);
        if (fields.size) return;
        unsubscribe?.();
        unsubscribe = undefined;
      };
    },
  };
}

function getFieldRegistry(form: FieldFormStore, key: FieldStateKey) {
  let formRegistries = registries.get(form);
  if (!formRegistries) {
    formRegistries = {};
    registries.set(form, formRegistries);
  }
  formRegistries[key] ??= createFieldRegistry(form, key);
  return formRegistries[key];
}

/**
 * Returns the result of `getSnapshot`, and re-renders the component when it
 * changes. Unlike `useStoreState`, it only calls `getSnapshot` after the given
 * keys change for this field. Native validation sets the error of each invalid
 * field separately, so otherwise every field would check its state once for
 * every other field.
 * @param keys Pass a constant array. A new array subscribes again.
 */
export function useFieldState<T>(
  form: FieldFormStore,
  name: string,
  keys: readonly FieldStateKey[],
  getSnapshot: () => T,
) {
  const subscribeToField = useCallback(
    (listener: () => void) => {
      const cleanups = keys.map((key) =>
        getFieldRegistry(form, key).subscribe(name, listener),
      );
      return () => {
        for (const cleanup of cleanups) {
          cleanup();
        }
      };
    },
    [form, name, keys],
  );
  return useSyncExternalStore(subscribeToField, getSnapshot, getSnapshot);
}
