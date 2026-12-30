import { Button } from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

export default function Example() {
  const [confirming, setConfirming] = createSignal(false);
  const [hint, setHint] = createSignal("");
  const [ref, setRef] = createSignal(() => (element: HTMLButtonElement) => {
    element.accessKey = "d";
  });
  const cancel = () => {
    setConfirming(false);
    setRef(() => (element: HTMLButtonElement) => element.focus());
  };

  return (
    <div class="grid gap-2">
      <Button
        {...styles(button)}
        {...{ ref: ref(), title: confirming() ? "Confirm deletion" : "Delete" }}
        onClick={() => setConfirming(true)}
      >
        Delete draft
      </Button>
      {confirming() && (
        <div role="group" aria-label="Delete this draft?">
          <Button
            {...styles(button)}
            autoFocus
            onClick={cancel}
            onFocusVisible={(event) => {
              event.preventDefault();
              setHint(`Press Enter to ${event.currentTarget.textContent}`);
            }}
          >
            Cancel
          </Button>
          <output>{hint()}</output>
        </div>
      )}
    </div>
  );
}
