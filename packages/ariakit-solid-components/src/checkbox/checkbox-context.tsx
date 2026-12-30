import type { JSX } from "@solidjs/web";
import { createContext, useContext } from "solid-js";
import type { CheckboxStore } from "./checkbox-store.ts";

export const CheckboxContextProvider = createContext<CheckboxStore | null>(
  null,
);
const ScopedContext = createContext<CheckboxStore | null>(null);

/** Returns the store from the nearest checkbox provider, if any. */
export function useCheckboxContext() {
  return useContext(CheckboxContextProvider) ?? undefined;
}

export function useCheckboxScopedContext(onlyScoped = false) {
  return (
    useContext(ScopedContext) ?? (onlyScoped ? undefined : useCheckboxContext())
  );
}

export function useCheckboxProviderContext() {
  const store = useCheckboxContext();
  if (store === useContext(ScopedContext)) return;
  return store;
}

export function CheckboxScopedContextProvider(props: {
  value: CheckboxStore;
  children?: JSX.Element;
}) {
  return (
    <ScopedContext value={props.value}>
      <CheckboxContextProvider value={props.value}>
        {props.children}
      </CheckboxContextProvider>
    </ScopedContext>
  );
}
