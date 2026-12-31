import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

const options = ["Copy", "Move", "Delete"];

export default function Example() {
  const [confirming, setConfirming] = createSignal(false);
  let renders = 0;
  let output: HTMLOutputElement | undefined;

  // Count new renders of the option list without triggering an update.
  const Options = () => {
    renders++;
    if (output) {
      output.textContent = String(renders - 1);
    }
    return options.map((option) => <Ariakit.Button>{option}</Ariakit.Button>);
  };

  return (
    <div class="p-4">
      <Ariakit.DialogProvider>
        <Ariakit.DialogDisclosure>Open options</Ariakit.DialogDisclosure>
        <Ariakit.Dialog aria-label="Options" class="fixed inset-4 bg-white">
          <Options />
          <Ariakit.Button onClick={() => setConfirming(true)}>
            Continue
          </Ariakit.Button>
          {confirming() && <Ariakit.Button autoFocus>Confirm</Ariakit.Button>}
          <p>
            Renders after mount:{" "}
            <output
              ref={(element) => {
                output = element;
              }}
            >
              {renders - 1}
            </output>
          </p>
        </Ariakit.Dialog>
      </Ariakit.DialogProvider>
    </div>
  );
}
