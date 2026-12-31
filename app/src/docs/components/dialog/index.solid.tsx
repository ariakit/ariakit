import {
  Dialog,
  DialogDescription,
  DialogDisclosure,
  DialogDismiss,
  DialogHeading,
  DialogProvider,
} from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import {
  dialog,
  dialogDescription,
  dialogHeading,
} from "@ariakit/ui/styles/dialog";
import { input } from "@ariakit/ui/styles/input";
import { createSignal } from "solid-js";

export default function Example() {
  const [draft, setDraft] = createSignal("Can we meet at noon tomorrow?");
  const [editor, setEditor] = createSignal<HTMLTextAreaElement>();
  const [cancel, setCancel] = createSignal<HTMLButtonElement>();
  return (
    <DialogProvider>
      <div class="grid w-80 max-w-full gap-3">
        <label class="grid gap-1">
          Message
          <textarea
            {...input.html()}
            ref={setEditor}
            value={draft()}
            onInput={(event) => setDraft(event.currentTarget.value)}
          />
        </label>
        <DialogDisclosure
          {...button.html({
            $lightnessPush: true,
            class: "justify-self-end",
          })}
          disabled={!draft()}
        >
          Discard draft
        </DialogDisclosure>
      </div>
      <Dialog
        {...dialog.html({ class: "grid gap-2" })}
        initialFocus={cancel}
        finalFocus={editor}
      >
        <DialogHeading {...dialogHeading.html()}>Discard draft?</DialogHeading>
        <DialogDescription {...dialogDescription.html()}>
          You can’t recover this message once you discard it.
        </DialogDescription>
        <div class="mt-2 flex flex-wrap justify-end gap-2">
          <DialogDismiss
            {...button.html({ $layer: "danger" })}
            onClick={() => setDraft("")}
          >
            Discard
          </DialogDismiss>
          <DialogDismiss
            {...button.html({ $lightnessPush: true })}
            ref={setCancel}
          >
            Cancel
          </DialogDismiss>
        </div>
      </Dialog>
    </DialogProvider>
  );
}
