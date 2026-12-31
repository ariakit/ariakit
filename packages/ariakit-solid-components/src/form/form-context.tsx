import type { StringLike } from "@ariakit/components/form/types";
import { createStoreContext } from "@ariakit/solid-utils";
import { invariant } from "@ariakit/utils";
import { createUniqueId } from "solid-js";
import {
  CollectionContextProvider,
  CollectionScopedContextProvider,
} from "../collection/collection-context.tsx";
import type { CollectionItemOptions } from "../collection/collection-item.tsx";
import type { FormStore, FormStoreItem } from "./form-store.ts";

const ctx = createStoreContext<FormStore>(
  [CollectionContextProvider],
  [CollectionScopedContextProvider],
);

/** Returns the nearest form or form provider's store. */
export const useFormContext = ctx.useContext;
export const useFormScopedContext = ctx.useScopedContext;
export const useFormProviderContext = ctx.useProviderContext;
export const FormContextProvider = ctx.ContextProvider;
export const FormScopedContextProvider = ctx.ScopedContextProvider;

export function useFormSource(props: { store?: FormStore }, component: string) {
  const context = useFormContext();

  return () => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        (component === "Form"
          ? "Form must receive a `store` prop or be wrapped in a FormProvider component."
          : `${component} must be wrapped in a Form component.`),
    );

    return store;
  };
}

interface FormItemContextOptions {
  store?: FormStore;
  name: StringLike;
}

export function useFormItemContext(
  props: FormItemContextOptions,
  component: string,
) {
  const store = useFormSource(props, component);
  return { store, name: () => String(props.name) };
}

interface FormItemOptions extends FormItemContextOptions {
  id?: string | false;
  getItem?: CollectionItemOptions["getItem"];
}

/** Adds a field name and type to the node registered by CollectionItem. */
export function useFormItem(
  props: FormItemOptions,
  component: string,
  type: FormStoreItem["type"],
) {
  const { store, name } = useFormItemContext(props, component);
  const defaultId = createUniqueId();
  const itemProps = {
    get id() {
      return props.id || defaultId;
    },
    get store() {
      return store();
    },
    getItem: ((item) => {
      const next = { ...item, name: name(), type };
      return props.getItem ? props.getItem(next) : next;
    }) satisfies NonNullable<CollectionItemOptions["getItem"]>,
  };

  return { store, name, itemProps };
}
