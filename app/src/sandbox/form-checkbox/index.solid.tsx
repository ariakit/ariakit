import * as ak from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { checkbox } from "@ariakit/ui/styles/checkbox";
import { createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

const toppings = ["Basil", "Garlic", "Olives"];

function PizzaForm() {
  let toppingsRef: HTMLDivElement | undefined;
  const form = ak.createFormStore({ defaultValues: { toppings: ["Basil"] } });
  const values = ak.useStoreState(form, "values");

  return (
    <ak.Form store={form} aria-label="Pizza" class="grid gap-2">
      <ak.FormGroup
        ref={(node) => {
          toppingsRef = node;
        }}
      >
        <ak.FormGroupLabel>Toppings</ak.FormGroupLabel>
        {toppings.map((topping) => (
          <label class="flex gap-2">
            <ak.FormCheckbox
              name={form.names.toppings}
              value={topping}
              {...styles(checkbox)}
            />
            {topping}
          </label>
        ))}
      </ak.FormGroup>
      <label class="flex gap-2">
        {/* Clears the other toppings before the checkbox adds its own. */}
        <ak.FormCheckbox
          name={form.names.toppings}
          value="Surprise me"
          onChange={() => form.setValue(form.names.toppings, [])}
          {...styles(checkbox)}
        />
        Surprise me
      </label>
      <ak.Button
        onClick={() => form.setValue(form.names.toppings, ["Garlic", "Olives"])}
        {...styles(button)}
      >
        Use the special
      </ak.Button>
      <ak.Button
        // Clicks the checkboxes to run their own event handlers.
        onClick={() => {
          const inputs = toppingsRef?.querySelectorAll("input");
          for (const input of inputs ?? []) {
            if (input.checked) continue;
            input.click();
          }
        }}
        {...styles(button)}
      >
        Add all the toppings
      </ak.Button>
      <ak.FormReset {...styles(button)}>Reset</ak.FormReset>
      <output>Order: {values().toppings.join(", ") || "plain"}</output>
    </ak.Form>
  );
}

const maxSides = 2;

function SidesForm() {
  const [values, setValues] = createSignal({ sides: ["Salad"] });
  const form = ak.createFormStore({
    get values() {
      return values();
    },
    setValues: (nextValues: ReturnType<typeof values>) => {
      if (nextValues.sides.length > maxSides) return;
      setValues(nextValues);
    },
  });

  return (
    <ak.Form store={form} aria-label="Sides" class="grid gap-2">
      <ak.FormGroup>
        <ak.FormGroupLabel>Up to two sides</ak.FormGroupLabel>
        {["Salad", "Fries", "Bread"].map((side) => (
          <label class="flex gap-2">
            <ak.FormCheckbox
              name={form.names.sides}
              value={side}
              {...styles(checkbox)}
            />
            {side}
          </label>
        ))}
      </ak.FormGroup>
    </ak.Form>
  );
}

export default function Example() {
  return (
    <div class="grid gap-6">
      <PizzaForm />
      <SidesForm />
    </div>
  );
}
