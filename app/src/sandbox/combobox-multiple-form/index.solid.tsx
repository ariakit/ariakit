import * as ak from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import {
  comboboxInput,
  comboboxItem,
  comboboxPopover,
} from "@ariakit/ui/styles/combobox";
import { createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

export default function Example() {
  const [order, setOrder] = createSignal("");
  return (
    <form
      class="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setOrder(
          data
            .getAll("drink")
            .filter((value) => typeof value === "string")
            .join(", ") || "Nothing ordered",
        );
      }}
    >
      <ak.ComboboxProvider
        defaultSelectedValue={["Tea"]}
        resetValueOnHide={false}
      >
        <ak.ComboboxLabel>Drinks</ak.ComboboxLabel>
        <ak.ComboboxAnchor class="flex gap-1">
          <ak.Combobox {...styles(comboboxInput)} name="drink" />
          <ak.ComboboxDisclosure {...styles(button)} />
          <ak.ComboboxCancel {...styles(button)} hideWhenEmpty />
        </ak.ComboboxAnchor>
        <ak.ComboboxPopover {...styles(comboboxPopover)} unmountOnHide>
          <ak.ComboboxHeading>Choose drinks</ak.ComboboxHeading>
          {["Tea", "Water"].map((drink) => (
            <ak.ComboboxItem {...styles(comboboxItem)} value={drink}>
              <ak.ComboboxItemCheck>✓</ak.ComboboxItemCheck>
              {drink}
            </ak.ComboboxItem>
          ))}
          <ak.ComboboxDismiss {...styles(button)}>Done</ak.ComboboxDismiss>
        </ak.ComboboxPopover>
        <output aria-label="Search">
          <ak.ComboboxInputValue />
        </output>
        <output aria-label="Selected">
          <ak.ComboboxSelectedValue fallback={["None"]}>
            {(values) => values.join(", ")}
          </ak.ComboboxSelectedValue>
        </output>
      </ak.ComboboxProvider>
      <ak.Button {...styles(button)} type="submit">
        Order
      </ak.Button>
      <output aria-label="Order">{order()}</output>
    </form>
  );
}
