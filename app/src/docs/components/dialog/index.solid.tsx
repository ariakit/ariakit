import {
  Button,
  Dialog,
  DialogDescription,
  DialogDismiss,
  DialogHeading,
} from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import {
  dialog,
  dialogDescription,
  dialogDismiss,
  dialogHeading,
} from "@ariakit/ui/styles/dialog";
import { createSignal } from "solid-js";

export default function Example() {
  const [open, setOpen] = createSignal(false);
  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        {...button.html({ $lightnessPush: true })}
      >
        Show modal
      </Button>
      <Dialog
        open={open()}
        onClose={() => setOpen(false)}
        {...dialog.html({ class: "flex flex-col gap-4" })}
      >
        <DialogHeading {...dialogHeading.html()}>Success</DialogHeading>
        <DialogDescription {...dialogDescription.html()}>
          Your payment has been successfully processed. We have emailed your
          receipt.
        </DialogDescription>
        <DialogDismiss
          {...dialogDismiss.html({ $layer: "brand", class: "self-end" })}
        >
          OK
        </DialogDismiss>
      </Dialog>
    </>
  );
}
