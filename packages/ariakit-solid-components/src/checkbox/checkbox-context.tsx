import { createStoreContext } from "@ariakit/solid-utils";
import type { CheckboxStore } from "./checkbox-store.ts";

const ctx = createStoreContext<CheckboxStore>();

/** Returns the store from the nearest checkbox context, if any. */
export const useCheckboxContext = ctx.useContext;
export const useCheckboxScopedContext = ctx.useScopedContext;
export const useCheckboxProviderContext = ctx.useProviderContext;
export const CheckboxContextProvider = ctx.ContextProvider;
export const CheckboxScopedContextProvider = ctx.ScopedContextProvider;
