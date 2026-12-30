import { Button, Dialog, DialogDismiss, DialogHeading } from "@ariakit/solid";
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { ToastContainer, toast } from "react-toastify";
import { createSignal, onCleanup } from "solid-js";
import "react-toastify/dist/ReactToastify.css";
import "./style.css";

function Notifications() {
  // React only owns the notification container. Keep its host outside the
  // dialog so a toast can outlive the modal that created it.
  let root: ReturnType<typeof createRoot> | undefined;
  onCleanup(() => root?.unmount());
  return (
    <div
      ref={(host) => {
        root = createRoot(host);
        root.render(
          createElement(ToastContainer, { className: "toast-container" }),
        );
      }}
    />
  );
}

export default function Example() {
  const [open, setOpen] = createSignal(false);
  return (
    <>
      <div class="wrapper">
        <Button class="button" onClick={() => toast("Hello!")}>
          Say Hello
        </Button>
        <Button class="button" onClick={() => setOpen(true)}>
          Show modal
        </Button>
        <Dialog
          open={open()}
          onClose={() => setOpen(false)}
          getPersistentElements={() => document.querySelectorAll(".Toastify")}
          backdrop={(props) => <div {...props} class="backdrop" />}
          class="dialog"
        >
          <DialogHeading class="heading">Notification</DialogHeading>
          <p class="description">Click on the button below to show a toast.</p>
          <div class="buttons">
            <Button class="button" onClick={() => toast("Hello!")}>
              Say Hello
            </Button>
            <DialogDismiss class="button secondary">Cancel</DialogDismiss>
          </div>
        </Dialog>
      </div>
      <Notifications />
    </>
  );
}
