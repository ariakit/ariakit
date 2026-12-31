import type { JSX } from "@solidjs/web";
import { omit } from "solid-js";
import { TooltipContextProvider } from "./tooltip-context.tsx";
import type { TooltipStoreProps } from "./tooltip-store.ts";
import { createTooltipStore } from "./tooltip-store.ts";

/**
 * Provides a tooltip store to [Tooltip](https://ariakit.com/components/tooltip)
 * components.
 * @see https://ariakit.com/components/tooltip
 * @example
 * ```jsx
 * <TooltipProvider timeout={250}>
 *   <TooltipAnchor />
 *   <Tooltip />
 * </TooltipProvider>
 * ```
 */
export function TooltipProvider(props: TooltipProviderProps = {}) {
  const store = createTooltipStore(omit(props, "children"));

  return (
    <TooltipContextProvider value={store}>
      {props.children}
    </TooltipContextProvider>
  );
}

export interface TooltipProviderProps extends TooltipStoreProps {
  children?: JSX.Element;
}
