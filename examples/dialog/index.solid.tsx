import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";
import "./style.css";

export default function Example() {
  const [open, setOpen] = createSignal(false);
  return (
    <>
      <Ariakit.Button onClick={() => setOpen(true)} class="button">
        Show modal
      </Ariakit.Button>
      <Ariakit.Dialog
        open={open()}
        onClose={() => setOpen(false)}
        class="dialog"
      >
        <Ariakit.DialogHeading class="heading">Success</Ariakit.DialogHeading>
        <p class="description">
          Your payment has been successfully processed. We have emailed your
          receipt.
        </p>
        <div>
          <Ariakit.DialogDismiss class="button">OK</Ariakit.DialogDismiss>
        </div>
      </Ariakit.Dialog>
    </>
  );
}
