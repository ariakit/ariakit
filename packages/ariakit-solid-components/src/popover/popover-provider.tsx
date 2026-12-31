import type { JSX } from "@solidjs/web";
import { omit } from "solid-js";
import { PopoverContextProvider } from "./popover-context.tsx";
import type { PopoverStoreProps } from "./popover-store.ts";
import { createPopoverStore } from "./popover-store.ts";

/**
 * Provides a popover store to [Popover](https://ariakit.com/components/popover)
 * components.
 * @see https://ariakit.com/components/popover
 * @example
 * ```jsx
 * <PopoverProvider>
 *   <PopoverDisclosure />
 *   <Popover />
 * </PopoverProvider>
 * ```
 */
export function PopoverProvider(props: PopoverProviderProps = {}) {
  const store = createPopoverStore(omit(props, "children"));

  return (
    <PopoverContextProvider value={store}>
      {props.children}
    </PopoverContextProvider>
  );
}

export interface PopoverProviderProps extends PopoverStoreProps {
  children?: JSX.Element;
}
