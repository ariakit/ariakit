import { createStoreContext } from "@ariakit/solid-utils";
import { invariant } from "@ariakit/utils";
import { createContext } from "solid-js";
import type { Accessor } from "solid-js";
import {
  CompositeContextProvider,
  CompositeScopedContextProvider,
} from "../composite/composite-context.tsx";
import {
  PopoverContextProvider,
  PopoverScopedContextProvider,
} from "../popover/popover-context.tsx";
import type { ComboboxStore } from "./combobox-store.ts";

const ctx = createStoreContext<ComboboxStore>(
  [PopoverContextProvider, CompositeContextProvider],
  [PopoverScopedContextProvider, CompositeScopedContextProvider],
);

/** Returns the store shared by the nearest combobox provider or list. */
export const useComboboxContext = ctx.useContext;
export const useComboboxScopedContext = ctx.useScopedContext;
export const useComboboxProviderContext = ctx.useProviderContext;
export const ComboboxContextProvider = ctx.ContextProvider;
export const ComboboxScopedContextProvider = ctx.ScopedContextProvider;

export const ComboboxListRoleContext = createContext<{
  store: ComboboxStore;
  role: string;
} | null>(null);
export const ComboboxItemValueContext = createContext<
  Accessor<string | undefined>
>(() => undefined);
export const ComboboxItemCheckedContext = createContext<Accessor<boolean>>(
  () => false,
);
export const ComboboxHeadingContext = createContext<
  readonly [Accessor<string | undefined>, (id: string) => () => void] | null
>(null);

export function useComboboxStoreSource(
  props: { store?: ComboboxStore },
  component: string,
  context: ComboboxStore | undefined,
) {
  return () => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        `${component} must receive a \`store\` prop or be wrapped in a ComboboxProvider component.`,
    );

    return store;
  };
}
