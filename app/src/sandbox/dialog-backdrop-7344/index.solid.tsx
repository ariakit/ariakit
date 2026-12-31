import * as Ariakit from "@ariakit/solid";

// Regression fixture for https://github.com/ariakit/ariakit/issues/7344. The
// backdrop is fixed and covers the viewport, so the dialog has to be positioned
// as well. Otherwise it stays in flow behind the backdrop, which covers the
// dismiss button.
const css = `
  .backdrop {
    background: rgb(0 0 0 / 0.4);
  }
  .dialog {
    position: fixed;
    inset: 0.75rem;
    z-index: 50;
    margin: auto;
    display: flex;
    flex-direction: column;
    gap: 1rem;
    width: 24rem;
    height: fit-content;
    max-width: calc(100vw - 1.5rem);
    border-radius: 1rem;
    background: white;
    color: black;
    padding: 1.5rem;
  }
`;

export default function Example() {
  const dialog = Ariakit.createDialogStore();
  return (
    <>
      <style>{css}</style>
      <Ariakit.Button onClick={dialog.show}>Show dialog</Ariakit.Button>
      <Ariakit.Dialog
        store={dialog}
        backdrop={(props) => <div {...props} class="backdrop" />}
        class="dialog"
      >
        <Ariakit.DialogHeading>Success</Ariakit.DialogHeading>
        <p>
          While this dialog is closed, the backdrop must carry the{" "}
          <code>hidden</code> attribute, like the dialog itself.
        </p>
        <Ariakit.DialogDismiss>Close</Ariakit.DialogDismiss>
      </Ariakit.Dialog>
    </>
  );
}
