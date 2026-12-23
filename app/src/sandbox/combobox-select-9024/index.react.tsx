import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  Input,
  InputField,
  InputLabel,
} from "@ariakit/ui/components/input.ariakit.react";
import { useId, useRef, useState, version } from "react";
import { SelectField } from "./select-field.react.tsx";
import type { SelectComponent } from "./select-field.react.tsx";

const fruits = ["Apple", "Banana", "Cherry"];
const toppings = ["Honey", "Nuts", "Yogurt"];
const countries = ["Argentina", "Brazil", "United States"];
const times = ["Morning", "", "Noon", "Evening"];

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

function DeliveryForm({ component }: FormProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [deliveries, setDeliveries] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [included, setIncluded] = useState(true);
  return (
    <section aria-label={`${component} delivery`} className="grid gap-4">
      <form
        ref={formRef}
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const time = data.has("time")
            ? getText(data, "time") || "None"
            : "Not included";
          setDeliveries((deliveries) => [...deliveries, time]);
        }}
      >
        <SelectField
          component={component}
          label="Time"
          name={included ? "time" : undefined}
          // The default time has no item until the times load.
          items={loaded ? times : []}
          defaultValue="Noon"
        />
        <div className="flex gap-2">
          <Button type="submit">Deliver</Button>
          <Button type="reset">Reset</Button>
        </div>
      </form>
      <Button onClick={() => setLoaded(true)}>Load times</Button>
      <Button
        onClick={() => {
          formRef.current?.reset();
          formRef.current?.reset();
        }}
      >
        Reset twice
      </Button>
      <Button onClick={() => setIncluded((included) => !included)}>
        {included ? "Exclude time" : "Include time"}
      </Button>
      <div role="status">
        {deliveries.map((time, index) => (
          <p key={index}>{`Delivery ${index + 1}: ${time}`}</p>
        ))}
      </div>
    </section>
  );
}

function NewsletterForm({ component }: FormProps) {
  const [subscribed, setSubscribed] = useState(false);
  const [message, setMessage] = useState("");
  return (
    <form
      aria-label={`${component} newsletter`}
      className="flex flex-col gap-4"
      action={async (data) => {
        // React resets the form in the same commit that adds the name.
        setSubscribed(true);
        setMessage(
          data.has("frequency")
            ? `Frequency: ${getText(data, "frequency")}`
            : "Confirm the frequency",
        );
      }}
    >
      <SelectField
        component={component}
        label="Frequency"
        name={subscribed ? "frequency" : undefined}
        items={["Daily", "Weekly", "Monthly"]}
        defaultValue="Weekly"
      />
      <Button type="submit">{subscribed ? "Confirm" : "Subscribe"}</Button>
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
          <DeliveryForm component={component} />
          {supportsActions && <SignUpForm component={component} />}
          {supportsActions && <NewsletterForm component={component} />}
        </section>
      ))}
    </div>
  );
}
