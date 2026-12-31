import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";
import "./style.css";

function DialogWithStore() {
  const dialog = Ariakit.createDialogStore();

  return (
    <div>
      <Ariakit.Button class="button" onClick={dialog.show}>
        Show dialog with store
      </Ariakit.Button>
      <Ariakit.Dialog
        store={dialog}
        unmountOnHide
        backdrop={(props) => <div {...props} class="backdrop" />}
        class="dialog dialog-long-leave"
      >
        <Ariakit.DialogHeading class="heading">
          Dialog with store
        </Ariakit.DialogHeading>
        <p>This dialog waits for the closing animation before unmounting.</p>
        <Ariakit.DialogDismiss class="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>
    </div>
  );
}

function DialogWithoutStore() {
  const [open, setOpen] = createSignal(false);

  return (
    <div>
      <Ariakit.Button class="button" onClick={() => setOpen(true)}>
        Show dialog without store
      </Ariakit.Button>
      <Ariakit.Dialog
        open={open()}
        onClose={() => setOpen(false)}
        unmountOnHide
        backdrop={(props) => <div {...props} class="backdrop" />}
        class="dialog dialog-long-leave"
      >
        <Ariakit.DialogHeading class="heading">
          Dialog without store
        </Ariakit.DialogHeading>
        <p>
          This dialog should wait for the closing animation before unmounting.
        </p>
        <Ariakit.DialogDismiss class="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>
    </div>
  );
}

function RouteDialogWithoutUnmountOnHide() {
  const [route, setRoute] = createSignal("/");

  return (
    <div>
      <Ariakit.Button class="button" onClick={() => setRoute("/plus")}>
        Show route dialog without unmountOnHide
      </Ariakit.Button>
      <Ariakit.Dialog
        open={route() === "/plus"}
        onClose={(event) => {
          event.preventDefault();
          setRoute("/");
        }}
        backdrop={false}
        class="dialog dialog-no-transition"
        render={(props) => (
          <div hidden={props.hidden}>
            <div {...props} />
          </div>
        )}
      >
        <Ariakit.DialogHeading class="heading">
          Route dialog without unmountOnHide
        </Ariakit.DialogHeading>
        <p>This dialog should keep the previous route close behavior.</p>
        <Ariakit.DialogDismiss class="button">Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>
    </div>
  );
}

export default function Example() {
  return (
    <div class="root">
      <DialogWithStore />
      <DialogWithoutStore />
      <RouteDialogWithoutUnmountOnHide />
    </div>
  );
}
