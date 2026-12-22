import { createContext } from "react";

/**
 * How many times the enclosing menu list was shown. `MenuItem` registers its
 * item again when this changes, because the element of an item can change while
 * the list is hidden.
 */
export const MenuListShowCountContext = createContext(0);
