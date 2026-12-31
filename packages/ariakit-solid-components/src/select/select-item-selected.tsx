import type { JSX } from "@solidjs/web";
import { useContext } from "solid-js";
import { SelectItemCheckedContext } from "./select-context.tsx";

/** Renders children with the selected state of the enclosing item. */
export function SelectItemSelected(props: SelectItemSelectedProps) {
  const selected = useContext(SelectItemCheckedContext);
  return <>{props.children(selected())}</>;
}

export interface SelectItemSelectedProps {
  children: (selected: boolean) => JSX.Element;
}
