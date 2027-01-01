import { Button, DialogDismiss } from "@ariakit/react";
import {
  Dialog,
  DialogHeading,
} from "@ariakit/ui/components/dialog.ariakit.react";
import { button } from "@ariakit/ui/styles/button";
import { dialogDismiss } from "@ariakit/ui/styles/dialog";
import { input } from "@ariakit/ui/styles/input";
import { useState } from "react";

export default function Example() {
  const [open, setOpen] = useState(false);
  const [warningOpen, setWarningOpen] = useState(false);
  const [value, setValue] = useState("");
  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        {...button.jsx({ $lightnessPush: true })}
      >
        New post
      </Button>
      <Dialog
        open={open}
        autoFocusOnShow={!warningOpen}
        onClose={(event) => {
          if (value) {
            event.preventDefault();
            setWarningOpen(true);
          } else {
            setOpen(false);
          }
        }}
        className="flex flex-col gap-4"
      >
        <DialogHeading>New post</DialogHeading>
        <textarea
          aria-label="Post"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          {...input.jsx({ className: "min-h-24" })}
        />
        <DialogDismiss
          {...dialogDismiss.jsx({
            $lightnessPush: true,
            className: "self-end",
          })}
        >
          Cancel
        </DialogDismiss>

        <Dialog
          open={warningOpen}
          onClose={() => setWarningOpen(false)}
          $maxWidth={80}
          className="flex flex-col gap-4"
        >
          <DialogHeading>Discard this post?</DialogHeading>
          <div className="flex flex-wrap justify-end gap-2">
            <DialogDismiss {...dialogDismiss.jsx({ $lightnessPush: true })}>
              Keep editing
            </DialogDismiss>
            <DialogDismiss
              onClick={() => {
                setValue("");
                setOpen(false);
              }}
              {...dialogDismiss.jsx({ $layer: "danger" })}
            >
              Discard
            </DialogDismiss>
          </div>
        </Dialog>
      </Dialog>
    </>
  );
}
