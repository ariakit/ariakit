import { get } from "@ariakit/components/form/form-store";
import type { FormStore as FieldFormStore } from "@ariakit/components/form/form-store";
import { unstable_createKeyedSubscription } from "@ariakit/store";
import { isServer } from "@solidjs/web";
import { createSignal, onCleanup } from "solid-js";
import type { Accessor } from "solid-js";

export const valueSubscription = unstable_createKeyedSubscription({
  storeKeys: ["values"],
  getState: (form: FieldFormStore) => form.getState().values,
  getSelector: (name: string) => {
    const path = name.split(".");
    return (values) => get<unknown>(values, path);
  },
});

// Native validation can set hundreds of errors in sequence. An untouched field
// only needs its touched flag, so keep it out of the error subscription.
const touchedSubscription = unstable_createKeyedSubscription({
  storeKeys: ["touched"],
  getState: (form: FieldFormStore) => form.getState().touched,
  getSelector: (name: string) => {
    const path = name.split(".");
    return (touched) => get<boolean>(touched, path);
  },
});

const errorSubscription = unstable_createKeyedSubscription({
  storeKeys: ["errors"],
  getState: (form: FieldFormStore) => form.getState().errors,
  getSelector: (name: string) => {
    const path = name.split(".");
    return (errors) => get<unknown>(errors, path);
  },
});

// Share one keyed listener per field. Reads follow both a replacement form and
// a new name, such as a row being reused by an indexed list.
export function useFieldState<T>(
  source: Accessor<FieldFormStore>,
  key: Accessor<string>,
  subscription: typeof valueSubscription,
  read: (form: FieldFormStore, name: string) => T,
  options?: { enabled: Accessor<boolean>; fallback: T },
): Accessor<T> {
  const [value, setValue] = createSignal(
    () => {
      const form = source();
      const name = key();
      if (options && !options.enabled()) {
        return options.fallback;
      }
      if (!isServer) {
        onCleanup(
          subscription.subscribe(form, name, () => {
            setValue(() => read(form, name));
          }),
        );

        subscription.track(form, name);
      }

      return read(form, name);
    },
    { ownedWrite: true },
  );

  return value;
}

export function useFieldError(
  source: Accessor<FieldFormStore>,
  name: Accessor<string>,
) {
  const touched = useFieldState(
    source,
    name,
    touchedSubscription,
    (form, key) => form.getFieldTouched(key),
  );

  return useFieldState(
    source,
    name,
    errorSubscription,
    (form, key) => form.getError(key),
    { enabled: touched, fallback: undefined },
  );
}
