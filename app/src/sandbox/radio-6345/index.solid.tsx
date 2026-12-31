import * as Ariakit from "@ariakit/solid";
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";

export default function Example() {
  const [fruit, setFruit] = createSignal("none");

  // Commit the value only when the radio that fired the event is checked.
  // Arrow-key selection used to silently defeat this gate because the forwarded
  // focus event still had checked === false. See
  // https://github.com/ariakit/ariakit/issues/6345
  const onChange: JSX.ChangeEventHandler<HTMLInputElement, Event> = (event) => {
    if (event.currentTarget.checked) {
      setFruit(event.currentTarget.value);
    }
  };

  return (
    <div style={{ display: "grid", gap: "16px" }}>
      <Ariakit.RadioProvider>
        <Ariakit.RadioGroup aria-label="Fruits">
          <label>
            <Ariakit.Radio value="apple" onChange={onChange} /> apple
          </label>
          <label>
            <Ariakit.Radio value="orange" onChange={onChange} /> orange
          </label>
          <label>
            <Ariakit.Radio value="watermelon" onChange={onChange} /> watermelon
          </label>
        </Ariakit.RadioGroup>
      </Ariakit.RadioProvider>
      <output>Selected fruit: {fruit()}</output>
    </div>
  );
}
