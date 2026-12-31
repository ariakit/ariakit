import * as Ariakit from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { radio, radioField } from "@ariakit/ui/styles/radio";
import { createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

function BasicRadios() {
  return (
    <Ariakit.RadioProvider>
      <Ariakit.RadioGroup aria-label="Basic radios">
        <label>
          <Ariakit.Radio value="apple" /> Basic apple
        </label>
        <label>
          <Ariakit.Radio value="orange" /> Basic orange
        </label>
        <label>
          <Ariakit.Radio value="watermelon" /> Basic watermelon
        </label>
      </Ariakit.RadioGroup>
    </Ariakit.RadioProvider>
  );
}

function DefaultRadios() {
  return (
    <Ariakit.RadioProvider defaultValue="orange">
      <Ariakit.RadioGroup aria-label="Default radios">
        <label>
          <Ariakit.Radio value="apple" /> Default apple
        </label>
        <label>
          <Ariakit.Radio value="orange" /> Default orange
        </label>
        <label>
          <Ariakit.Radio value="watermelon" /> Default watermelon
        </label>
      </Ariakit.RadioGroup>
    </Ariakit.RadioProvider>
  );
}

interface ChangeRadiosProps {
  custom?: boolean;
}

function ChangeRadios({ custom = false }: ChangeRadiosProps) {
  const [changes, setChanges] = createSignal(0);
  const kind = custom ? "Custom" : "Native";

  return (
    <Ariakit.RadioProvider>
      <Ariakit.RadioGroup aria-label={`${kind} changes`}>
        {["apple", "orange", "watermelon"].map((value) =>
          custom ? (
            <Ariakit.Radio<"button">
              render={(props) => <button {...props} />}
              value={value}
              onChange={() => setChanges((count) => count + 1)}
            >
              {kind} {value}
            </Ariakit.Radio>
          ) : (
            <label>
              <Ariakit.Radio
                value={value}
                onChange={() => setChanges((count) => count + 1)}
              />
              {kind} {value}
            </label>
          ),
        )}
      </Ariakit.RadioGroup>
      <output aria-label={`${kind} change count`}>{changes()}</output>
    </Ariakit.RadioProvider>
  );
}

function ControlledRadios() {
  const [channel, setChannel] = createSignal("email");
  const [savedChannel, setSavedChannel] = createSignal("");

  return (
    <form
      aria-label="Contact preferences"
      onReset={(event) => {
        // The owner restores checked. A native reset would overwrite that
        // update with each input's defaultChecked after this handler.
        event.preventDefault();
        setChannel("email");
      }}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const savedValue = data.get("channel");
        setSavedChannel(typeof savedValue === "string" ? savedValue : "");
      }}
    >
      <Ariakit.RadioProvider>
        <Ariakit.RadioGroup aria-label="Contact channel">
          {["email", "sms"].map((value) => (
            <label>
              <Ariakit.Radio
                name="channel"
                value={value}
                checked={channel() === value}
                onChange={(event) => {
                  if (!event.currentTarget.checked) return;
                  setChannel(event.currentTarget.value);
                }}
              />
              {value === "email" ? "Email" : "SMS"}
            </label>
          ))}
        </Ariakit.RadioGroup>
      </Ariakit.RadioProvider>
      <button type="reset">Restore defaults</button>
      <button type="submit">Save preferences</button>
      <output aria-label="Saved channel">{savedChannel()}</output>
    </form>
  );
}

function ControlledCustomRadios() {
  const [fruit, setFruit] = createSignal("apple");
  const [changes, setChanges] = createSignal(0);

  return (
    <Ariakit.RadioProvider>
      <Ariakit.RadioGroup aria-label="Controlled custom radios">
        {["apple", "orange"].map((value) => (
          <Ariakit.Radio<"button">
            render={(props) => <button {...props} />}
            value={value}
            checked={fruit() === value}
            onChange={(event) => {
              setChanges((count) => count + 1);
              if (event.currentTarget.checked) {
                setFruit(event.currentTarget.value);
              }
            }}
          >
            Controlled {value}
          </Ariakit.Radio>
        ))}
      </Ariakit.RadioGroup>
      <button type="button" onClick={() => setFruit("apple")}>
        Reset controlled radios
      </button>
      <output aria-label="Controlled change count">{changes()}</output>
    </Ariakit.RadioProvider>
  );
}

function ShippingRadios() {
  const shipping = Ariakit.createRadioStore();
  const cost = Ariakit.useStoreState(shipping, "value");
  const [price, setPrice] = createSignal(0);
  const [pending, setPending] = createSignal(false);

  return (
    <Ariakit.RadioProvider
      store={shipping}
      value={price()}
      setValue={(value) => {
        if (value === 0) {
          setPrice(0);
        } else {
          setPending(true);
        }
      }}
    >
      <Ariakit.RadioGroup aria-label="Shipping">
        <label {...styles(radioField)}>
          <Ariakit.Radio value={0} {...styles(radio)} />
          Standard
        </label>
        <label {...styles(radioField)}>
          <Ariakit.Radio value={5} {...styles(radio)} />
          Express
        </label>
      </Ariakit.RadioGroup>
      {pending() && (
        <Ariakit.Button
          {...styles(button)}
          onClick={() => {
            setPending(false);
            setPrice(5);
          }}
        >
          Confirm $5 upgrade
        </Ariakit.Button>
      )}
      <output aria-label="Shipping cost">${cost()}</output>
    </Ariakit.RadioProvider>
  );
}

export default function Example() {
  return (
    <main>
      <h1>Radio selection and change events</h1>
      <BasicRadios />
      <DefaultRadios />
      <ChangeRadios />
      <ChangeRadios custom />
      <ControlledRadios />
      <ControlledCustomRadios />
      <ShippingRadios />
    </main>
  );
}
