import { useId } from "react";

/** The id of the label of a field. */
export function useLabel() {
  return `label-${useId()}`;
}
