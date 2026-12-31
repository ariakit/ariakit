import * as Ariakit from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { dialog } from "@ariakit/ui/styles/dialog";
import { createSignal, flush } from "solid-js";
import { styles } from "../styles.solid.ts";

function ModalDialog() {
  const [open, setOpen] = createSignal(false);

  return (
    <>
      <Ariakit.Button onClick={() => setOpen(true)}>Show modal</Ariakit.Button>
      <Ariakit.Dialog
        open={open()}
        onClose={() => setOpen(false)}
        style={{ position: "relative", "z-index": 1 }}
      >
        <Ariakit.DialogHeading>Success</Ariakit.DialogHeading>
        <p>Your payment has been successfully processed.</p>
        <Ariakit.DialogDismiss>OK</Ariakit.DialogDismiss>
      </Ariakit.Dialog>
      <button>Outside dialog</button>
    </>
  );
}

// Flush the close before dispatching the close event returns.
function SynchronousCloseDialog() {
  const [open, setOpen] = createSignal(false);

  return (
    <>
      <Ariakit.Button onClick={() => setOpen(true)}>
        Show details
      </Ariakit.Button>
      <Ariakit.Dialog
        open={open()}
        modal={false}
        onClose={() => {
          setOpen(false);
          flush();
        }}
      >
        <Ariakit.DialogHeading>Details</Ariakit.DialogHeading>
        <Ariakit.DialogDismiss>Close details</Ariakit.DialogDismiss>
      </Ariakit.Dialog>
      <p>Text outside the details</p>
    </>
  );
}

// onClose runs before the open state changes, so hiding the store from onClose
// makes a second hide request while the first one is still running.
function HideFromCloseDialog() {
  const dialog = Ariakit.createDialogStore();
  const [closes, setCloses] = createSignal(0);

  return (
    <>
      <Ariakit.Button onClick={dialog.show}>Show settings</Ariakit.Button>
      <Ariakit.Dialog
        store={dialog}
        modal={false}
        onClose={() => {
          setCloses((count) => count + 1);
          dialog.hide();
        }}
      >
        <Ariakit.DialogHeading>Settings</Ariakit.DialogHeading>
        <Ariakit.DialogDismiss>Close settings</Ariakit.DialogDismiss>
      </Ariakit.Dialog>
      <p>Settings close events: {closes()}</p>
    </>
  );
}

export default function Example() {
  return (
    <>
      <ModalDialog />
      <SynchronousCloseDialog />
      <HideFromCloseDialog />
      <DraftDialog />
    </>
  );
}

function DraftDialog() {
  const store = Ariakit.createDialogStore();
  const [dirty, setDirty] = createSignal(false);
  const [requests, setRequests] = createSignal(0);

  return (
    <>
      <Ariakit.DialogDisclosure store={store} {...styles(button)}>
        Write note
      </Ariakit.DialogDisclosure>
      <Ariakit.Dialog
        store={store}
        unmountOnHide
        hideOnEscape={!dirty()}
        onClose={(event) => {
          if (!dirty()) {
            setRequests(0);
            return;
          }

          event.preventDefault();
          setRequests((count) => count + 1);

          // A linked owner can also request a close while handling this one.
          store.hide();
        }}
        {...styles(dialog, { class: "grid gap-3" })}
      >
        <Ariakit.DialogHeading>Note</Ariakit.DialogHeading>
        <label>
          Message
          <input
            class="rounded border p-2"
            onInput={(event) => setDirty(!!event.currentTarget.value)}
          />
        </label>
        {requests() > 0 && dirty() && (
          <p role="alert">
            Clear your draft before closing. Attempts: {requests()}
          </p>
        )}
        <Ariakit.DialogDismiss {...styles(button)}>
          Close note
        </Ariakit.DialogDismiss>
      </Ariakit.Dialog>
    </>
  );
}
