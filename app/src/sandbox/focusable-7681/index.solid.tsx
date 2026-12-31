import { Button, Focusable } from "@ariakit/solid";
import { Portal } from "@solidjs/web";
import { createSignal, Show } from "solid-js";

export default function Example() {
  const [root, setRoot] = createSignal<ShadowRoot>();
  const [buttonCalls, setButtonCalls] = createSignal(0);
  const [comboboxCalls, setComboboxCalls] = createSignal(0);
  return (
    <div>
      <Button>Document action</Button>
      <div ref={(host) => setRoot(host.attachShadow({ mode: "open" }))} />
      <Show when={root()}>
        {(mount) => (
          <Portal mount={mount()}>
            <Button onFocusVisible={() => setButtonCalls((calls) => calls + 1)}>
              Shadow action
            </Button>
            <Focusable<"input">
              render={(props) => <input {...props} />}
              role="combobox"
              aria-expanded="false"
              aria-label="Shadow fruit"
              onFocusVisible={() => setComboboxCalls((calls) => calls + 1)}
            />
          </Portal>
        )}
      </Show>
      <p>Shadow action focus-visible calls: {buttonCalls()}</p>
      <p>Shadow fruit focus-visible calls: {comboboxCalls()}</p>
    </div>
  );
}
