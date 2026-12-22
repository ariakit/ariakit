import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { dialog } from "@ariakit/ui/styles/dialog";

function InviteDialog() {
  return (
    <ak.DialogProvider>
      <ak.DialogDisclosure {...button.jsx()}>Invite people</ak.DialogDisclosure>
      <ak.Dialog
        {...dialog.jsx()}
        backdrop={
          <div className="invite-backdrop bg-black/40 opacity-0 transition-opacity duration-200 data-enter:opacity-100" />
        }
      >
        <ak.DialogHeading>Invite people</ak.DialogHeading>
        <ak.DialogDismiss {...button.jsx()}>Close</ak.DialogDismiss>
      </ak.Dialog>
    </ak.DialogProvider>
  );
}

// The page shows the notice without opening it, so its backdrop shows too. The
// backdrop only dims the page and lets clicks through.
function NoticeDialog() {
  return (
    <ak.Dialog
      alwaysVisible
      modal={false}
      backdrop={
        <div className="notice-backdrop pointer-events-none bg-black/10" />
      }
    >
      <ak.DialogHeading>Maintenance on Sunday</ak.DialogHeading>
    </ak.Dialog>
  );
}

export default function Example() {
  return (
    <div className="flex flex-col gap-4">
      <InviteDialog />
      <NoticeDialog />
    </div>
  );
}
