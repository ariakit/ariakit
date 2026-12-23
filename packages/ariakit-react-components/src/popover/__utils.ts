import { createContext } from "react";
import type { PopoverStoreState } from "./popover-store.ts";

export type Placement = PopoverStoreState["placement"];

type BasePlacementOf<T extends string> = T extends `${infer Base}-${string}`
  ? Base
  : T;

export type BasePlacement = BasePlacementOf<Placement>;

export function getBasePlacement(placement: Placement) {
  // Every Placement union member starts with its base side.
  return placement.split("-")[0] as BasePlacement;
}

/**
 * Whether the closest popover is closed and its content doesn't show. Closed
 * content still shows with the `alwaysVisible` prop, for example.
 */
export const PopoverHiddenContext = createContext(false);
