import { Button } from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { input, inputField, inputLabel } from "@ariakit/ui/styles/input";
import { createSignal, createUniqueId, flush } from "solid-js";
import { styles } from "../styles.solid.ts";
import { SelectField } from "./select-field.solid.tsx";
import type { SelectComponent } from "./select-field.solid.tsx";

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
  const [message, setMessage] = createSignal("");

  return (
    <form
      aria-label={`${component} order`}
      class="flex flex-col gap-4"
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
      <div class="flex gap-2">
        <Button {...styles(button)} type="submit">
          Order
        </Button>
        <Button {...styles(button)} type="reset">
          Reset
        </Button>
      </div>
      <p role="status">{message()}</p>
    </form>
  );
}

function ShippingForm({ component }: FormProps) {
  const [country, setCountry] = createSignal("Brazil");
  const [message, setMessage] = createSignal("");

  return (
    <form
      aria-label={`${component} shipping`}
      class="flex flex-col gap-4"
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
        value={country()}
        setValue={setCountry}
      />
      <div class="flex gap-2">
        <Button {...styles(button)} type="submit">
          Ship
        </Button>
        <Button {...styles(button)} type="reset">
          Reset
        </Button>
      </div>
      <p role="status">{message()}</p>
    </form>
  );
}

function SignUpForm({ component }: FormProps) {
  const id = createUniqueId();
  const [username, setUsername] = createSignal("");
  const [message, setMessage] = createSignal("");

  return (
    <form
      aria-label={`${component} sign-up`}
      class="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        const username = getText(data, "username");
        const taken = username === "ana";
        setUsername(username);
        setMessage(
          taken
            ? "This username is taken"
            : `Created ${username} in ${getText(data, "country")}`,
        );

        // Commit the action result before the native form reset.
        flush();
        form.reset();
      }}
    >
      <div {...styles(inputField)}>
        <label {...styles(inputLabel)} for={id}>
          Username
        </label>
        <input
          {...styles(input)}
          id={id}
          name="username"
          defaultValue={username()}
        />
      </div>
      <SelectField
        component={component}
        label="Country"
        name="country"
        items={countries}
        defaultValue="United States"
      />
      <Button {...styles(button)} type="submit">
        Create account
      </Button>
      <p role="status">{message()}</p>
    </form>
  );
}

function DeliveryForm({ component }: FormProps) {
  let formRef: HTMLFormElement | null = null;
  const [deliveries, setDeliveries] = createSignal<string[]>([]);
  const [loaded, setLoaded] = createSignal(false);
  const [included, setIncluded] = createSignal(true);

  return (
    <section aria-label={`${component} delivery`} class="grid gap-4">
      <form
        ref={(node) => {
          formRef = node;
        }}
        class="flex flex-col gap-4"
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
          name={included() ? "time" : undefined}
          // The default time has no item until the times load.
          items={loaded() ? times : []}
          defaultValue="Noon"
        />
        <div class="flex gap-2">
          <Button {...styles(button)} type="submit">
            Deliver
          </Button>
          <Button {...styles(button)} type="reset">
            Reset
          </Button>
        </div>
      </form>
      <Button {...styles(button)} onClick={() => setLoaded(true)}>
        Load times
      </Button>
      <Button
        {...styles(button)}
        onClick={() => {
          formRef?.reset();
          formRef?.reset();
        }}
      >
        Reset twice
      </Button>
      <Button
        {...styles(button)}
        onClick={() => setIncluded((included) => !included)}
      >
        {included() ? "Exclude time" : "Include time"}
      </Button>
      <div role="status">
        {deliveries().map((time, index) => (
          <p>{`Delivery ${index + 1}: ${time}`}</p>
        ))}
      </div>
    </section>
  );
}

function NewsletterForm({ component }: FormProps) {
  const [subscribed, setSubscribed] = createSignal(false);
  const [message, setMessage] = createSignal("");

  return (
    <form
      aria-label={`${component} newsletter`}
      class="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        setSubscribed(true);
        setMessage(
          data.has("frequency")
            ? `Frequency: ${getText(data, "frequency")}`
            : "Confirm the frequency",
        );

        // Commit the action result before the native form reset.
        flush();
        form.reset();
      }}
    >
      <SelectField
        component={component}
        label="Frequency"
        name={subscribed() ? "frequency" : undefined}
        items={["Daily", "Weekly", "Monthly"]}
        defaultValue="Weekly"
      />
      <Button {...styles(button)} type="submit">
        {subscribed() ? "Confirm" : "Subscribe"}
      </Button>
      <p role="status">{message()}</p>
    </form>
  );
}

export default function Example() {
  return (
    <div class="grid grid-cols-2 gap-12">
      {(["ComboboxSelect", "Select"] as const).map((component) => (
        <section class="flex w-64 flex-col gap-8">
          <h2>{component}</h2>
          <OrderForm component={component} />
          <ShippingForm component={component} />
          <DeliveryForm component={component} />
          <SignUpForm component={component} />
          <NewsletterForm component={component} />
        </section>
      ))}
    </div>
  );
}
