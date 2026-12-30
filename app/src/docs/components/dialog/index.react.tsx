import {
  Dialog,
  DialogDescription,
  DialogDisclosure,
  DialogDismiss,
  DialogHeading,
  DialogProvider,
} from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import {
  dialog,
  dialogDescription,
  dialogHeading,
} from "@ariakit/ui/styles/dialog";
import { input } from "@ariakit/ui/styles/input";
import { useRef, useState } from "react";

export default function Example() {
  const [draft, setDraft] = useState("Can we meet at noon tomorrow?");
  const editor = useRef<HTMLTextAreaElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  return (
    <DialogProvider>
      <div className="grid w-80 max-w-full gap-3">
        <label className="grid gap-1">
          Message
          <textarea
            {...input.jsx()}
            ref={editor}
            value={draft}
            onChange={(event) => setDraft(event.currentTarget.value)}
          />
        </label>
        <DialogDisclosure
          {...button.jsx({
            $lightnessPush: true,
            className: "justify-self-end",
          })}
          disabled={!draft}
        >
          Discard draft
        </DialogDisclosure>
      </div>
      <Dialog
        {...dialog.jsx({ className: "grid gap-2" })}
        initialFocus={cancel}
        finalFocus={editor}
      >
        <DialogHeading {...dialogHeading.jsx()}>Discard draft?</DialogHeading>
        <DialogDescription {...dialogDescription.jsx()}>
          You can’t recover this message once you discard it.
        </DialogDescription>
        <div className="mt-2 flex flex-wrap justify-end gap-2">
          <DialogDismiss
            {...button.jsx({ $layer: "danger" })}
            onClick={() => setDraft("")}
          >
            Discard
          </DialogDismiss>
          <DialogDismiss {...button.jsx({ $lightnessPush: true })} ref={cancel}>
            Cancel
          </DialogDismiss>
        </div>
      </Dialog>
    </DialogProvider>
  );
}
