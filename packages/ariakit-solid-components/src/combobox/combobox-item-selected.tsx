import type { JSX } from "@solidjs/web";
import { useContext } from "solid-js";
import { ComboboxItemCheckedContext } from "./combobox-context.tsx";

/** Renders children with the enclosing item's selected state. */
export function ComboboxItemSelected(props: ComboboxItemSelectedProps) {
  const selected = useContext(ComboboxItemCheckedContext);
  return <>{props.children(selected())}</>;
}

export interface ComboboxItemSelectedProps {
  children: (selected: boolean) => JSX.Element;
}
