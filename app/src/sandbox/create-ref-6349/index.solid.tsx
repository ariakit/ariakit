import { Button } from "@ariakit/solid";
import { createSignal } from "solid-js";

// A function value must survive both initialization and reset. A setter treats
// a bare function as an updater and would focus the field immediately.
export default function Example() {
  let nameInput: HTMLInputElement | undefined;
  let emailInput: HTMLInputElement | undefined;
  const focusName = () => nameInput?.focus();
  const focusEmail = () => emailInput?.focus();
  const [handler, setHandler] = createSignal(() => focusName);

  return (
    <div class="flex flex-col items-start gap-3">
      <label>
        Name
        <input
          ref={(element) => {
            nameInput = element;
          }}
        />
      </label>
      <label>
        Email
        <input
          ref={(element) => {
            emailInput = element;
          }}
        />
      </label>
      <Button onClick={handler()}>Focus field</Button>
      <Button onClick={() => setHandler(() => focusEmail)}>
        Use email handler
      </Button>
      <Button onClick={() => setHandler(() => focusName)}>
        Restore default
      </Button>
      <output>Stored value type: {typeof handler()}</output>
    </div>
  );
}
