import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

export default function Example() {
  const [open, setOpen] = createSignal(false);
  const [name, setName] = createSignal("");
  const [notes, setNotes] = createSignal("");

  // Replace the callback on every keystroke without replacing the portal.
  const getRef = (key: string, value: string) => (node: HTMLElement | null) => {
    if (!node) return;
    node.classList.add(key + "-portal");
    node.dataset[key] = value;
  };
  return (
    <>
      <Ariakit.Button onClick={() => setOpen(true)} class="px-2 py-1">
        Open dialog
      </Ariakit.Button>

      <Ariakit.Dialog
        open={open()}
        onClose={() => setOpen(false)}
        portalRef={getRef("dialog", name())}
        class="fixed inset-12 z-50 flex flex-col items-start gap-4 rounded-lg bg-white p-4 text-black"
      >
        <Ariakit.DialogHeading class="text-xl font-semibold">
          Profile
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss class="px-2 py-1">Close</Ariakit.DialogDismiss>
        <input
          aria-label="Name"
          class="rounded border border-gray-300 p-1"
          value={name()}
          onInput={(event) => setName(event.currentTarget.value)}
        />
      </Ariakit.Dialog>

      <Ariakit.Portal portalRef={getRef("notes", notes())}>
        <input
          aria-label="Notes"
          class="rounded border border-gray-300 p-1"
          value={notes()}
          onInput={(event) => setNotes(event.currentTarget.value)}
        />
      </Ariakit.Portal>
    </>
  );
}
