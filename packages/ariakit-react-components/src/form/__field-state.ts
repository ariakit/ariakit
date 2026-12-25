import { get } from "@ariakit/components/form/form-store";
import { unstable_createKeyedSubscription } from "@ariakit/store";
import type { FormStore } from "./form-store.ts";

type FieldFormStore = Omit<FormStore, "useValue" | "useValidate" | "useSubmit">;

export const valueSubscription = unstable_createKeyedSubscription({
  storeKeys: ["values"],
  getState: (form: FieldFormStore) => form.getState().values,
  getSelector: (name: string) => {
    const path = name.split(".");
    return (values) => get<unknown>(values, path);
  },
});

// A field only shows its error after it's touched.
export const validitySubscription = unstable_createKeyedSubscription({
  storeKeys: ["errors", "touched"],
  getState: (form: FieldFormStore) => form.getState(),
  getSelector: (name: string) => {
    // Native validation sets the error of each invalid field separately, and
    // each of these updates reads every field, so split the name only once.
    const path = name.split(".");
    return ({ errors, touched }) =>
      get(touched, path) ? get<unknown>(errors, path) : undefined;
  },
});
