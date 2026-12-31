import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

export default function Example() {
  const [value, setValue] = createSignal("");

  const warning = Ariakit.createDialogStore();
  const dialog = Ariakit.createDialogStore({
    setOpen(open) {
      if (!open) {
        // Whenever the dialog is closed, we reset the post value and make sure
        // the warning dialog is closed as well.
        setValue("");
        warning.hide();
      }
    },
  });

  const warningOpen = Ariakit.useStoreState(warning, "open");

  // Opens the warning dialog when the post dialog attempts to close while
  // there's an unsaved post value.
  const warnOnHide = (event: Pick<Event, "preventDefault">) => {
    if (!value()) return true;
    warning.show();
    event.preventDefault();
    return false;
  };

  return (
    <>
      <Ariakit.Button onClick={dialog.show} class="button">
        Post
      </Ariakit.Button>
      <Ariakit.Dialog
        store={dialog}
        class="dialog fixed inset-x-4 top-20 mx-auto max-w-md rounded bg-white p-6"
        backdrop={(props) => (
          <div {...props} class="backdrop fixed inset-0 bg-black/20" />
        )}
        // Trigger the autoFocus behavior again whenever the warning dialog is
        // closed.
        autoFocusOnShow={!warningOpen()}
        // Prevents the dialog from closing when the user presses the escape key
        // or clicks outside the dialog while the post value is not empty.
        hideOnEscape={warnOnHide}
        hideOnInteractOutside={warnOnHide}
      >
        <Ariakit.DialogHeading hidden class="heading">
          Post
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss
          class="button secondary dismiss"
          onClick={warnOnHide}
        />
        <form
          class="form"
          onSubmit={(event) => {
            event.preventDefault();
            dialog.hide();
          }}
        >
          <label>
            <Ariakit.VisuallyHidden>Post</Ariakit.VisuallyHidden>
            <Ariakit.Focusable<"textarea">
              autoFocus
              render={(props) => (
                <textarea
                  {...props}
                  rows={5}
                  class="input"
                  placeholder="What is happening?"
                  value={value()}
                  onInput={(event) => setValue(event.currentTarget.value)}
                />
              )}
            />
          </label>
          <Ariakit.Button type="submit" class="button primary">
            Post
          </Ariakit.Button>
        </form>
        <Ariakit.Dialog
          store={warning}
          backdrop={(props) => (
            <div {...props} class="backdrop fixed inset-0 bg-black/20" />
          )}
          class="dialog warning-dialog fixed inset-x-4 top-32 z-50 mx-auto max-w-sm rounded bg-white p-6"
        >
          <Ariakit.DialogHeading class="heading">
            Save post?
          </Ariakit.DialogHeading>
          <Ariakit.DialogDescription>
            You can save this to send later from your drafts.
          </Ariakit.DialogDescription>
          <Ariakit.Button class="button primary" onClick={dialog.hide}>
            Save
          </Ariakit.Button>
          <Ariakit.Button class="button secondary" onClick={dialog.hide}>
            Discard
          </Ariakit.Button>
        </Ariakit.Dialog>
      </Ariakit.Dialog>
    </>
  );
}
