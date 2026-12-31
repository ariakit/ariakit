import { useStoreState } from "@ariakit/solid-store";
import { createInstance } from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import { getPopupRole, invariant } from "@ariakit/utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import type { DisclosureOptions } from "../disclosure/disclosure.tsx";
import { useDisclosure } from "../disclosure/disclosure.tsx";
import { useDialogProviderContext } from "./dialog-context.tsx";
import type { DialogStore } from "./dialog-store.ts";

const TagName = "button";
type TagName = typeof TagName;

/** Returns trigger props for the dialog supplied by store or provider. */
export function useDialogDisclosure<T extends ValidComponent = TagName>(
  props?: DialogDisclosureProps<T>,
): Props<T>;
export function useDialogDisclosure(props: DialogDisclosureProps = {}) {
  const context = useDialogProviderContext();

  const store = () => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "DialogDisclosure must receive a `store` prop or be wrapped in a DialogProvider component.",
    );

    return store;
  };

  const content = useStoreState(store, "contentElement");

  return useDisclosure(
    merge(props, {
      get store() {
        return store();
      },
      get "aria-haspopup"() {
        const role = getPopupRole(content());
        return (
          props["aria-haspopup"] ?? (typeof role === "string" ? role : "dialog")
        );
      },
    }),
  );
}

/** Renders a button that toggles a dialog. */
export function DialogDisclosure<T extends ValidComponent = TagName>(
  props: DialogDisclosureProps<T>,
) {
  return createInstance(
    TagName,
    useDialogDisclosure(props as DialogDisclosureProps),
  );
}

export interface DialogDisclosureOptions<
  T extends ValidComponent = TagName,
> extends DisclosureOptions<T> {
  /** Defaults to the nearest DialogProvider's store. */
  store?: DialogStore;
}

export type DialogDisclosureProps<T extends ValidComponent = TagName> = Props<
  T,
  DialogDisclosureOptions<T>
>;
