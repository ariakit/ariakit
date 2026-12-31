import type { JSX } from "@solidjs/web";
import { omit } from "solid-js";
import { HovercardContextProvider } from "./hovercard-context.tsx";
import type { HovercardStoreProps } from "./hovercard-store.ts";
import { createHovercardStore } from "./hovercard-store.ts";

/**
 * Provides a hovercard store to
 * [Hovercard](https://ariakit.com/components/hovercard) components.
 * @see https://ariakit.com/components/hovercard
 * @example
 * ```jsx
 * <HovercardProvider timeout={250}>
 *   <HovercardAnchor />
 *   <Hovercard />
 * </HovercardProvider>
 * ```
 */
export function HovercardProvider(props: HovercardProviderProps = {}) {
  const store = createHovercardStore(omit(props, "children"));

  return (
    <HovercardContextProvider value={store}>
      {props.children}
    </HovercardContextProvider>
  );
}

export interface HovercardProviderProps extends HovercardStoreProps {
  children?: JSX.Element;
}
