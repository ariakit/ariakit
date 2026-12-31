import { createStoreContext } from "@ariakit/solid-utils";
import { createContext } from "solid-js";
import type { Accessor } from "solid-js";
import {
  CompositeContextProvider,
  CompositeScopedContextProvider,
} from "../composite/composite-context.tsx";
import type { createDialogLabel } from "../dialog/dialog-context.tsx";
import {
  PopoverContextProvider,
  PopoverScopedContextProvider,
} from "../popover/popover-context.tsx";
import type { SelectStore } from "./select-store.ts";

const ctx = createStoreContext<SelectStore>(
  [PopoverContextProvider, CompositeContextProvider],
  [PopoverScopedContextProvider, CompositeScopedContextProvider],
);

/** Returns the store from the nearest select container. */
export const useSelectContext = ctx.useContext;
export const useSelectScopedContext = ctx.useScopedContext;
export const useSelectProviderContext = ctx.useProviderContext;
export const SelectContextProvider = ctx.ContextProvider;
export const SelectScopedContextProvider = ctx.ScopedContextProvider;
export const SelectItemCheckedContext = createContext<Accessor<boolean>>(
  () => false,
);
export const SelectHeadingContext = createContext<ReturnType<
  typeof createDialogLabel
> | null>(null);
