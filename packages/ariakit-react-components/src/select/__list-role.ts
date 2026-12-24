import { useStoreState } from "@ariakit/react-store";
import { createContext, useContext } from "react";
import { isSameStore } from "../composite/__item-state.ts";
import type { SelectStore } from "./select-store.ts";

interface SelectListRole {
  store: SelectStore;
  /** It's undefined if the list doesn't set the role of the items. */
  role?: string;
}

/** The role that the closest `SelectList` has before its element mounts. */
export const SelectListRoleContext = createContext<SelectListRole | null>(null);

/**
 * Returns the role of the list for its items and rows. It's available in the
 * first render and on the server, before the list has an element.
 */
export function useSelectListRole(store?: SelectStore) {
  const listRole = useContext(SelectListRoleContext);
  const initialRole = isSameStore(store, listRole?.store)
    ? listRole?.role
    : undefined;
  // Subscribe only to the element, so that the items don't read its role each
  // time the active item changes.
  return useStoreState(store, ["listElement"], (state) => {
    if (!state?.listElement) return initialRole;
    return state.listElement.getAttribute("role");
  });
}
