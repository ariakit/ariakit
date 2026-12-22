import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  Input,
  InputField,
  InputLabel,
} from "@ariakit/ui/components/input.ariakit.react";
import { useId, useState, version } from "react";
import { SelectField } from "./select-field.react.tsx";
import type { SelectComponent } from "./select-field.react.tsx";

const fruits = ["Apple", "Banana", "Cherry"];
const toppings = ["Honey", "Nuts", "Yogurt"];
const countries = ["Argentina", "Brazil", "United States"];

function getText(data: FormData, ...names: string[]) {
  return names
    .flatMap((name) => data.getAll(name))
    .filter((value) => typeof value === "string")
    .join(", ");
}

interface FormProps {
  component: SelectComponent;
}

function OrderForm({ component }: FormProps) {
  const [message, setMessage] = useState("");
  return (
    <form
      aria-label={`${component} order`}
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setMessage(`Ordered ${getText(data, "fruit", "toppings")}`);
      }}
    >
      <SelectField
        component={component}
        label="Fruit"
        name="fruit"
        items={fruits}
        defaultValue="Banana"
      />
      <SelectField
        component={component}
        label="Toppings"
        name="toppings"
        items={toppings}
        defaultValue={["Nuts"]}
      />
      <div className="flex gap-2">
        <Button type="submit">Order</Button>
        <Button type="reset">Reset</Button>
      </div>
      <p role="status">{message}</p>
    </form>
  );
}

function ShippingForm({ component }: FormProps) {
  const [country, setCountry] = useState("Brazil");
  const [message, setMessage] = useState("");
  return (
    <form
      aria-label={`${component} shipping`}
      className="flex flex-col gap-4"
      onReset={() => setCountry("Brazil")}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setMessage(`Shipping to ${getText(data, "country")}`);
      }}
    >
      <SelectField
        component={component}
        label="Country"
        name="country"
        items={countries}
        value={country}
        setValue={setCountry}
      />
      <div className="flex gap-2">
        <Button type="submit">Ship</Button>
        <Button type="reset">Reset</Button>
      </div>
      <p role="status">{message}</p>
    </form>
  );
}

function SignUpForm({ component }: FormProps) {
  const id = useId();
  const [username, setUsername] = useState("");
  const [message, setMessage] = useState("");
  return (
    <form
      aria-label={`${component} sign-up`}
      className="flex flex-col gap-4"
      // React resets the form after each action.
      action={async (data) => {
        const username = getText(data, "username");
        const taken = username === "ana";
        setUsername(username);
        setMessage(
          taken
            ? "This username is taken"
            : `Created ${username} in ${getText(data, "country")}`,
        );
      }}
    >
      <InputField>
        <InputLabel htmlFor={id}>Username</InputLabel>
        <Input id={id} name="username" defaultValue={username} />
      </InputField>
      <SelectField
        component={component}
        label="Country"
        name="country"
        items={countries}
        defaultValue="United States"
      />
      <Button type="submit">Create account</Button>
      <p role="status">{message}</p>
    </form>
  );
}

// React 18 doesn't support function actions.
const supportsActions = !version.startsWith("18.");

export default function Example() {
  return (
    <div className="grid grid-cols-2 gap-12">
      {(["ComboboxSelect", "Select"] as const).map((component) => (
        <section key={component} className="flex w-64 flex-col gap-8">
          <h2>{component}</h2>
          <OrderForm component={component} />
          <ShippingForm component={component} />
          {supportsActions && <SignUpForm component={component} />}
        </section>
      ))}
    </div>
  );
}
