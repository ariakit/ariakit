import { Button, DialogDismiss } from "@ariakit/react";
import {
  Dialog,
  DialogDescription,
  DialogHeading,
} from "@ariakit/ui/components/dialog.ariakit.react";
import { button } from "@ariakit/ui/styles/button";
import { dialogDismiss } from "@ariakit/ui/styles/dialog";
import { useState } from "react";

export default function Example() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        {...button.jsx({ $lightnessPush: true })}
      >
        Show modal
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        className="flex flex-col gap-4"
      >
        <DialogHeading>Success</DialogHeading>
        <DialogDescription>
          Your payment has been successfully processed. We have emailed your
          receipt.
        </DialogDescription>
        <DialogDismiss
          {...dialogDismiss.jsx({ $layer: "brand", className: "self-end" })}
        >
          OK
        </DialogDismiss>
      </Dialog>
    </>
  );
}
