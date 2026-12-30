import * as Core from "@ariakit/components/hovercard/hovercard-store";
import { createStoreProps } from "@ariakit/solid-store";
import type { PopoverStoreOptions } from "../popover/popover-store.ts";
import { usePopoverStoreProps } from "../popover/popover-store.ts";
import { createHoverStore } from "./__store.ts";

export type {
  HovercardStore,
  HovercardStoreFunctions,
  HovercardStoreState,
} from "@ariakit/components/hovercard/hovercard-store";

export interface HovercardStoreOptions
  extends Core.HovercardStoreOptions, PopoverStoreOptions {}

export interface HovercardStoreProps
  extends HovercardStoreOptions, Core.HovercardStoreProps {}

/** Binds the hovercard options and inherited visibility and placement props. */
export function useHovercardStoreProps<T extends Core.HovercardStore>(
  store: T,
  props: HovercardStoreProps,
) {
  createStoreProps(store, props, "timeout");
  createStoreProps(store, props, "showTimeout");
  createStoreProps(store, props, "hideTimeout");
  return usePopoverStoreProps(store, props);
}

/** Creates a hovercard store owned by the current Solid scope. */
export function createHovercardStore(
  props: HovercardStoreProps = {},
): Core.HovercardStore {
  return useHovercardStoreProps(
    createHoverStore(Core.createHovercardStore, props),
    props,
  );
}

export const useHovercardStore = createHovercardStore;
