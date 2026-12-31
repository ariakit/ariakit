import { Command } from "@ariakit/solid/command";
import { createSignal } from "solid-js";

export default function Example() {
  const [defaultActivations, setDefaultActivations] = createSignal(0);
  const [enterDisabledActivations, setEnterDisabledActivations] =
    createSignal(0);
  const [spaceDisabledActivations, setSpaceDisabledActivations] =
    createSignal(0);
  return (
    <main>
      <h1>Command activation</h1>
      <Command<"div">
        role="button"
        render={(props) => <div {...props} />}
        onClick={() => setDefaultActivations((count) => count + 1)}
      >
        Default command
      </Command>
      <output aria-label="Default activations">{defaultActivations()}</output>

      <Command<"div">
        render={(props) => <div {...props} />}
        clickOnEnter={false}
        onClick={() => setEnterDisabledActivations((count) => count + 1)}
      >
        Enter disabled
      </Command>
      <output aria-label="Enter disabled activations">
        {enterDisabledActivations()}
      </output>

      <Command<"div">
        render={(props) => <div {...props} />}
        clickOnSpace={false}
        onClick={() => setSpaceDisabledActivations((count) => count + 1)}
      >
        Space disabled
      </Command>
      <output aria-label="Space disabled activations">
        {spaceDisabledActivations()}
      </output>
    </main>
  );
}
