import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

export default function Example() {
  const [open, setOpen] = createSignal(false);
  return (
    <>
      <Ariakit.Button onClick={() => setOpen(true)} class="px-2 py-1">
        Show modal
      </Ariakit.Button>
      <Ariakit.Dialog
        backdrop={false}
        open={open()}
        onClose={() => setOpen(false)}
        render={(props) => (
          <div
            class="fixed inset-0 z-50 flex items-center justify-center bg-black/10 transition-[background] duration-150 has-[[data-enter]]:bg-black/30"
            hidden={!open()}
          >
            <div
              class="relative z-50 max-w-96 rounded-lg bg-white p-4"
              {...props}
            />
          </div>
        )}
      >
        <Ariakit.DialogHeading class="text-xl font-semibold">
          Success
        </Ariakit.DialogHeading>
        <p>
          Your payment has been successfully processed. We have emailed your
          receipt.
        </p>
        <div>
          <Ariakit.DialogDismiss class="px-2 py-1">OK</Ariakit.DialogDismiss>
        </div>
      </Ariakit.Dialog>
    </>
  );
}
