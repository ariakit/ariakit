import * as Ariakit from "@ariakit/solid";
import "./style.css";

export default function Example() {
  const dialog = Ariakit.createDialogStore();
  return (
    <>
      <Ariakit.Button onClick={dialog.show} class="button">
        Show modal
      </Ariakit.Button>
      <Ariakit.Dialog
        store={dialog}
        backdrop={(props) => <div {...props} class="backdrop" />}
        class="dialog"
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
    </>
  );
}
