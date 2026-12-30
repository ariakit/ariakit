import { subscribe } from "@ariakit/store";
import { noop } from "@ariakit/utils";
import { createContext, useCallback, useContext } from "react";
import { useSyncExternalStore } from "use-sync-external-store/shim";
import { isSameStore } from "../composite/__item-state.ts";
import type { SelectStore } from "./select-store.ts";

interface SelectListRole {
  store: SelectStore;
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
  const subscribeList = useCallback(
    (listener: () => void) => {
      if (!store) return noop;
      return subscribe(store, ["listElement"], listener);
    },
    [store],
  );

  const getRole = () => {
    const listElement = store?.getState().listElement;
    if (!listElement) return initialRole;
    return listElement.getAttribute("role");
  };

  // Items that hydrate after the list, such as inside a Suspense boundary, must
  // match the HTML from the server first. Otherwise, React never updates their
  // role if the element has another one.
  return useSyncExternalStore(subscribeList, getRole, () => initialRole);
}
