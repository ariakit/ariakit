import { useId } from "react";

/** Returns an id for the element with the description, if there is one. */
export function useDescription(description?: string) {
  const id = useId();
  if (!description) return;
  return id;
}
