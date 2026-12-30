import { Button, Dialog, DialogDismiss, DialogHeading } from "@ariakit/solid";
import { createSignal, For } from "solid-js";

interface Notification {
  id: number;
}

export default function Example() {
  const [open, setOpen] = createSignal(false);
  const [notifications, setNotifications] = createSignal<Notification[]>([]);

  const showNotification = () => {
    setNotifications((current) => {
      const lastNotification = current.at(-1);
      const id = lastNotification ? lastNotification.id + 1 : 1;
      return [...current, { id }];
    });
  };

  const closeNotification = (id: number) => {
    setNotifications((current) =>
      current.filter((notification) => notification.id !== id),
    );
  };

  return (
    <>
      <Button class="button" onClick={showNotification}>
        Say Hello
      </Button>
      <Button class="button" onClick={() => setOpen(true)}>
        Show modal
      </Button>
      <Dialog
        open={open()}
        onClose={() => setOpen(false)}
        getPersistentElements={() =>
          document.querySelectorAll("[data-notifications]")
        }
        backdrop={(props) => (
          <div {...props} class="fixed inset-0 bg-black/20" />
        )}
        class="fixed inset-x-4 top-20 mx-auto max-w-md rounded bg-white p-4"
      >
        <DialogHeading>Notification</DialogHeading>
        <p>Click on the button below to show a notification.</p>
        <Button onClick={showNotification}>Say Hello</Button>
        <DialogDismiss>Cancel</DialogDismiss>
      </Dialog>
      <div
        data-notifications
        class="fixed right-4 top-4 z-50 flex flex-col gap-2"
      >
        <For each={notifications()}>
          {(notification) => (
            <div role="alert">
              Hello!
              <button
                aria-label="close"
                onClick={() => closeNotification(notification.id)}
              >
                Close
              </button>
            </div>
          )}
        </For>
      </div>
    </>
  );
}
