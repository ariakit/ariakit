import * as Core from "@ariakit/components/tooltip/tooltip-store";
import { createStoreProps } from "@ariakit/solid-store";
import { createHoverStore } from "../hovercard/__store.ts";
import type { HovercardStoreOptions } from "../hovercard/hovercard-store.ts";
import { useHovercardStoreProps } from "../hovercard/hovercard-store.ts";

export type {
  TooltipStore,
  TooltipStoreFunctions,
  TooltipStoreState,
} from "@ariakit/components/tooltip/tooltip-store";

export interface TooltipStoreOptions
  extends Core.TooltipStoreOptions, HovercardStoreOptions {}

export interface TooltipStoreProps
  extends TooltipStoreOptions, Core.TooltipStoreProps {}

/** Binds the tooltip options and inherited visibility and placement props. */
export function useTooltipStoreProps<T extends Core.TooltipStore>(
  store: T,
  props: TooltipStoreProps,
) {
  createStoreProps(store, props, "type");
  createStoreProps(store, props, "skipTimeout");
  return useHovercardStoreProps(store, props);
}

/** Creates a tooltip store owned by the current Solid scope. */
export function createTooltipStore(
  props: TooltipStoreProps = {},
): Core.TooltipStore {
  return useTooltipStoreProps(
    createHoverStore(Core.createTooltipStore, props),
    props,
  );
}

export const useTooltipStore = createTooltipStore;
