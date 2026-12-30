import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

export default function Example() {
  const [open, setOpen] = createSignal(false);
  return (
    <>
      <Ariakit.Button onClick={() => setOpen(true)} class="px-2 py-1">
        Show dialog
      </Ariakit.Button>
      <button type="button">Outside target</button>
      <Ariakit.Dialog
        open={open()}
        onClose={() => setOpen(false)}
        backdrop={false}
        class="fixed inset-x-0 top-16 z-50 mx-auto max-w-96 rounded-lg bg-white p-4 shadow-lg"
      >
        <Ariakit.DialogHeading class="text-xl font-semibold">
          Dialog
        </Ariakit.DialogHeading>
        <p>
          While this dialog is open, Ariakit listens for interactions outside of
          it on the document.
        </p>
        <Ariakit.DialogDismiss class="px-2 py-1">OK</Ariakit.DialogDismiss>
      </Ariakit.Dialog>
    </>
  );
}
