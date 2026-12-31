import * as Ariakit from "@ariakit/solid";
import { createSignal, onSettled } from "solid-js";

export default function Example() {
  let details: HTMLDetailsElement | undefined;
  const [loaded, setLoaded] = createSignal(false);
  const [open, setOpen] = createSignal(false);

  // The user may have opened the details before hydration.
  onSettled(() => {
    setOpen(!!details?.open);
    setLoaded(true);
  });

  return (
    <details
      ref={(element) => {
        details = element;
      }}
      open={open()}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <Ariakit.Button<"summary">
        class="button"
        render={(props) => <summary {...props} />}
      >
        Show modal
      </Ariakit.Button>
      <Ariakit.Dialog
        open={open()}
        onClose={() => setOpen(false)}
        // We're setting the modal prop to true only when JavaScript is enabled.
        // This means that the dialog will initially have a non-modal state with
        // no backdrop element, allowing users to interact with the content
        // behind. This is necessary because, before JavaScript finishes
        // loading, we can't automatically move focus to the dialog.
        modal={loaded()}
        backdrop={
          loaded() &&
          ((props) => (
            <div {...props} class="backdrop fixed inset-0 bg-black/20" />
          ))
        }
        alwaysVisible={!loaded()}
        class="dialog fixed inset-x-4 top-20 mx-auto max-w-md rounded bg-white p-6"
      >
        <Ariakit.DialogHeading class="heading">Success</Ariakit.DialogHeading>
        <p class="description">
          Your payment has been successfully processed. We have emailed your
          receipt.
        </p>
        <div>
          <Ariakit.DialogDismiss class="button">OK</Ariakit.DialogDismiss>
        </div>
      </Ariakit.Dialog>
    </details>
  );
}
