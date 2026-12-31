import { createContext } from "solid-js";

export const GroupLabelContext = createContext<
  ((id: string | undefined) => void) | null
>(null);
