import type { JSX } from "@solidjs/web";
import { omit } from "solid-js";
import { DialogContextProvider } from "./dialog-context.tsx";
import type { DialogStoreProps } from "./dialog-store.ts";
import { createDialogStore } from "./dialog-store.ts";

/** Provides a shared store to a dialog and its triggers. */
export function DialogProvider(props: DialogProviderProps = {}) {
  const store = createDialogStore(omit(props, "children"));

  return (
    <DialogContextProvider value={store}>
      {props.children}
    </DialogContextProvider>
  );
}

export interface DialogProviderProps extends DialogStoreProps {
  children?: JSX.Element;
}
