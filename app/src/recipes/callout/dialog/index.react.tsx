import {
  Callout,
  CalloutTitle,
} from "@ariakit/ui/components/callout.ariakit.react";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogDisclosure,
  DialogDismiss,
  DialogHeader,
  DialogHeaderContent,
  DialogHeading,
  DialogProvider,
} from "@ariakit/ui/components/dialog.ariakit.react";
import { useId, useRef } from "react";

export default function Example() {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const descriptionId = useId();
  const calloutId = useId();
  return (
    <DialogProvider>
      <DialogDisclosure $kind="bevel">Delete workspace</DialogDisclosure>
      {/* Focus starts on the choice that changes nothing. The callout is part
          of the description, so screen readers read the consequences when
          the dialog opens. */}
      <Dialog
        role="alertdialog"
        aria-describedby={`${descriptionId} ${calloutId}`}
        initialFocus={cancelRef}
        hideOnInteractOutside={false}
        className="flex flex-col gap-4"
      >
        <DialogHeader>
          <DialogHeaderContent>
            <DialogHeading>Delete “Marketing site”?</DialogHeading>
            <DialogDescription id={descriptionId}>
              Members lose access to the workspace and its settings.
            </DialogDescription>
          </DialogHeaderContent>
          <DialogClose />
        </DialogHeader>
        {/* The dialog heading already says what happens, so the callout
            hides its title. Screen readers still say "Caution". */}
        <Callout id={calloutId} type="caution">
          <CalloutTitle $show={false} />
          <p>
            This also removes 12 deployments and 3 domains. You can't undo this.
          </p>
        </Callout>
        <div className="flex justify-end gap-2">
          <DialogDismiss ref={cancelRef}>Cancel</DialogDismiss>
          <DialogDismiss $layer="danger" $kind="bevel">
            Delete workspace
          </DialogDismiss>
        </div>
      </Dialog>
    </DialogProvider>
  );
}
