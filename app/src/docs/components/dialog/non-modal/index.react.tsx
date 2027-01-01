import { Button, DialogDismiss } from "@ariakit/react";
import {
  Dialog,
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
        Show upload
      </Button>
      <Dialog
        modal={false}
        hideOnInteractOutside={false}
        open={open}
        onClose={() => setOpen(false)}
        $placement="bottom-end"
        $maxWidth={80}
        className="flex flex-col gap-4"
      >
        <DialogHeading>Upload in progress</DialogHeading>
        <DialogDismiss
          {...dialogDismiss.jsx({ $layer: "brand", className: "self-end" })}
        >
          Hide
        </DialogDismiss>
      </Dialog>
    </>
  );
}
