import { createStoreContext } from "@ariakit/solid-utils";
import { createContext } from "solid-js";
import type { Accessor } from "solid-js";
import {
  CompositeContextProvider,
  CompositeScopedContextProvider,
} from "../composite/composite-context.tsx";
import type { RadioStore } from "./radio-store.ts";

const ctx = createStoreContext<RadioStore>(
  [CompositeContextProvider],
  [CompositeScopedContextProvider],
);

/** Returns the nearest radio store. */
export const useRadioContext = ctx.useContext;

export const useRadioScopedContext = ctx.useScopedContext;

export const useRadioProviderContext = ctx.useProviderContext;

export const RadioContextProvider = ctx.ContextProvider;

export const RadioScopedContextProvider = ctx.ScopedContextProvider;

export const RadioGroupDisabledContext = createContext<Accessor<boolean>>(
  () => false,
);

// A native click unchecks the previous radio before the change event fires.
// Both elements need to reconcile when the owner declines that change.
export const RadioGroupChangeContext = createContext<{
  read: Accessor<void>;
  notify: () => void;
}>();
