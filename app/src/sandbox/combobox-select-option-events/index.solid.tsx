import * as ak from "@ariakit/solid";
import {
  comboboxItem,
  comboboxPopover,
  comboboxSelect,
} from "@ariakit/ui/styles/combobox";
import { input } from "@ariakit/ui/styles/input";
import { createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

export default function Example() {
  const [message, setMessage] = createSignal("");

  return (
    <div class="flex flex-col gap-2">
      <input {...styles(input)} aria-label="Name" />
      <ak.ComboboxProvider defaultSelectedValue="Apple">
        <ak.ComboboxSelectLabel>Fruit</ak.ComboboxSelectLabel>
        <ak.ComboboxSelect {...styles(comboboxSelect)} />
        <ak.ComboboxPopover {...styles(comboboxPopover)}>
          {["Apple", "Banana", "Pear"].map((value) => (
            <ak.ComboboxItem
              {...styles(comboboxItem)}
              value={value}
              onKeyDown={(event) => {
                if (!event.shiftKey) return;
                if (event.key !== "Tab") return;
                event.preventDefault();
                setMessage(`Press Enter to choose ${value}`);
              }}
              onBlur={(event) => {
                const next = event.relatedTarget;
                if (next instanceof Element) {
                  setMessage(`Moved from ${value} to ${next.textContent}`);
                }
              }}
            />
          ))}
        </ak.ComboboxPopover>
      </ak.ComboboxProvider>
      <output>{message()}</output>
    </div>
  );
}
