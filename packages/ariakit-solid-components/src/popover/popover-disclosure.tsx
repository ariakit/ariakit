import { createInstance } from "@ariakit/solid-utils";
import type { Props, WrapInstance } from "@ariakit/solid-utils";
import { invariant } from "@ariakit/utils";
import type { ValidComponent } from "@solidjs/web";
import { merge } from "solid-js";
import type { DialogDisclosureOptions } from "../dialog/dialog-disclosure.tsx";
import { useDialogDisclosure } from "../dialog/dialog-disclosure.tsx";
import {
  PopoverScopedContextProvider,
  usePopoverProviderContext,
} from "./popover-context.tsx";
import type { PopoverStore } from "./popover-store.ts";

const TagName = "button";
type TagName = typeof TagName;

/** Returns props for a disclosure that anchors and toggles a popover. */
export function usePopoverDisclosure<T extends ValidComponent = TagName>(
  props?: PopoverDisclosureProps<T>,
): Props<T>;
export function usePopoverDisclosure(props: PopoverDisclosureProps = {}) {
  const context = usePopoverProviderContext();

  const store = () => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "PopoverDisclosure must receive a `store` prop or be wrapped in a PopoverProvider component.",
    );

    return store;
  };

  const wrapInstance: WrapInstance = (render) => (
    <PopoverScopedContextProvider value={store()}>
      {props.wrapInstance ? props.wrapInstance(render) : render()}
    </PopoverScopedContextProvider>
  );

  return useDialogDisclosure(
    merge(props, {
      get store() {
        return store();
      },
      wrapInstance,
    }),
  );
}

/** Renders the button that toggles a popover. */
export function PopoverDisclosure<T extends ValidComponent = TagName>(
  props: PopoverDisclosureProps<T>,
) {
  return createInstance(
    TagName,
    usePopoverDisclosure(props as PopoverDisclosureProps),
  );
}

export interface PopoverDisclosureOptions<
  T extends ValidComponent = TagName,
> extends Omit<DialogDisclosureOptions<T>, "store"> {
  /** Defaults to the nearest PopoverProvider's store. */
  store?: PopoverStore;
}

export type PopoverDisclosureProps<T extends ValidComponent = TagName> = Props<
  T,
  PopoverDisclosureOptions<T>
>;
