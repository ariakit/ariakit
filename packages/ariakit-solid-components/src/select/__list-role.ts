import { useStoreState } from "@ariakit/solid-store";
import { createContext, useContext } from "solid-js";
import { isSameStore } from "../composite/__item-state.ts";
import type { SelectStore } from "./select-store.ts";

interface SelectListRole {
  store: SelectStore;
  role?: string;
}

export const SelectListRoleContext = createContext<SelectListRole | null>(null);

/**
 * A shared role is available before the list ref attaches, including on SSR.
 */
export function useSelectListRole(store: () => SelectStore) {
  const list = useContext(SelectListRoleContext);
  const element = useStoreState(
    () => (isSameStore(store(), list?.store) ? undefined : store()),
    "listElement",
  );

  return () =>
    isSameStore(store(), list?.store)
      ? list?.role
      : element()?.getAttribute("role");
}
