import { createContext } from "react";

/**
 * Returns whether an element that has the `autoFocus` prop should get focus
 * when it mounts. Call it when the element mounts, not while rendering.
 */
export const FocusableContext = createContext<(element: Element) => boolean>(
  () => true,
);
