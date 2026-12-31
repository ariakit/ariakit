import { createStoreContext } from "@ariakit/solid-utils";
import { createContext, createSignal } from "solid-js";
import {
  DisclosureContextProvider,
  DisclosureScopedContextProvider,
} from "../disclosure/disclosure-context.tsx";
import type { DialogStore } from "./dialog-store.ts";

const ctx = createStoreContext<DialogStore>(
  [DisclosureContextProvider],
  [DisclosureScopedContextProvider],
);

/** Returns the nearest dialog or dialog provider's store. */
export const useDialogContext = ctx.useContext;
export const useDialogScopedContext = ctx.useScopedContext;
export const useDialogProviderContext = ctx.useProviderContext;
export const DialogContextProvider = ctx.ContextProvider;
export const DialogScopedContextProvider = ctx.ScopedContextProvider;

// Solid may attach the next render's label before disposing the previous one.
// Only the current registration can remove its association.
type RegisterId = (id: string) => () => void;
export const DialogHeadingContext = createContext<RegisterId | null>(null);
export const DialogDescriptionContext = createContext<RegisterId | null>(null);

export function createDialogLabel() {
  const [id, setId] = createSignal<string | undefined>(undefined, {
    ownedWrite: true,
  });
  let current: object | undefined;

  const register: RegisterId = (value) => {
    const token = {};
    current = token;
    setId(value);

    return () => {
      if (current === token) {
        setId(undefined);
      }
    };
  };

  return [id, register] as const;
}
