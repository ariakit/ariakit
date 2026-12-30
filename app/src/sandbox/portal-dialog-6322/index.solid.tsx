import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

export default function Example() {
  const [notes, setNotes] = createSignal("");
  // Track the text to replace the ref on every keystroke.
  const getRef = (value: string) => (node: HTMLElement | null) => {
    if (node) node.dataset.notes = value;
  };
  return (
    <Ariakit.Portal portalRef={getRef(notes())}>
      <input
        aria-label="Notes"
        value={notes()}
        onInput={(event) => setNotes(event.currentTarget.value)}
      />
    </Ariakit.Portal>
  );
}
