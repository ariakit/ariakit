import * as Ariakit from "@ariakit/solid";

export default function Example() {
  const dialog = Ariakit.createDialogStore({ open: true });
  return (
    <Ariakit.Dialog
      store={dialog}
      class="dialog fixed inset-x-4 top-20 mx-auto max-w-md rounded bg-white p-6"
      backdrop={(props) => (
        <div {...props} class="backdrop fixed inset-0 bg-black/20" />
      )}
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
  );
}
