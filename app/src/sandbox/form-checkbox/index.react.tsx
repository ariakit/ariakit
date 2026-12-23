import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { checkbox } from "@ariakit/ui/styles/checkbox";
import { useRef, useState } from "react";

const toppings = ["Basil", "Garlic", "Olives"];

function PizzaForm() {
  const toppingsRef = useRef<HTMLDivElement>(null);
  const form = ak.useFormStore({ defaultValues: { toppings: ["Basil"] } });
  const values = ak.useStoreState(form, "values");
  return (
    <ak.Form store={form} aria-label="Pizza" className="grid gap-2">
      <ak.FormGroup ref={toppingsRef}>
        <ak.FormGroupLabel>Toppings</ak.FormGroupLabel>
        {toppings.map((topping) => (
          <label key={topping} className="flex gap-2">
            <ak.FormCheckbox
              name={form.names.toppings}
              value={topping}
              {...checkbox.jsx()}
            />
            {topping}
          </label>
        ))}
      </ak.FormGroup>
      <label className="flex gap-2">
        {/* Clears the other toppings before the checkbox adds its own. */}
        <ak.FormCheckbox
          name={form.names.toppings}
          value="Surprise me"
          onChange={() => form.setValue(form.names.toppings, [])}
          {...checkbox.jsx()}
        />
        Surprise me
      </label>
      <ak.Button
        onClick={() => form.setValue(form.names.toppings, ["Garlic", "Olives"])}
        {...button.jsx()}
      >
        Use the special
      </ak.Button>
      <ak.Button
        // Clicks the checkboxes to run their own event handlers.
        onClick={() => {
          const inputs = toppingsRef.current?.querySelectorAll("input");
          for (const input of inputs ?? []) {
            if (input.checked) continue;
            input.click();
          }
        }}
        {...button.jsx()}
      >
        Add all the toppings
      </ak.Button>
      <ak.FormReset {...button.jsx()}>Reset</ak.FormReset>
      <output>Order: {values.toppings.join(", ") || "plain"}</output>
    </ak.Form>
  );
}

const maxSides = 2;

function SidesForm() {
  const [values, setValues] = useState({ sides: ["Salad"] });
  const form = ak.useFormStore({
    values,
    setValues: (nextValues: typeof values) => {
      if (nextValues.sides.length > maxSides) return;
      setValues(nextValues);
    },
  });
  return (
    <ak.Form store={form} aria-label="Sides" className="grid gap-2">
      <ak.FormGroup>
        <ak.FormGroupLabel>Up to two sides</ak.FormGroupLabel>
        {["Salad", "Fries", "Bread"].map((side) => (
          <label key={side} className="flex gap-2">
            <ak.FormCheckbox
              name={form.names.sides}
              value={side}
              {...checkbox.jsx()}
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
    <div className="grid gap-6">
      <PizzaForm />
      <SidesForm />
    </div>
  );
}
