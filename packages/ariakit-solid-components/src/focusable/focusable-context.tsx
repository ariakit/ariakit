import { createContext } from "solid-js";

/** Whether a newly mounted autofocus target may take focus. */
export const FocusableContext = createContext<(element: Element) => boolean>(
  () => true,
);
