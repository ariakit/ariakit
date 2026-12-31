/**
 * @license
 * This file is part of Ariakit Plus. For the full license, see
 * https://ariakit.com/plus/license
 */
import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

export default function Example() {
  const [value, setValue] = createSignal("");
  const [postOpen, setPostOpen] = createSignal(false);
  const [warningOpen, setWarningOpen] = createSignal(false);

  const closePost = () => {
    setPostOpen(false);
    setValue("");
  };

  return (
    <>
      <Ariakit.Button onClick={() => setPostOpen(true)} class="button">
        Post
      </Ariakit.Button>
      <Ariakit.Dialog
        class="dialog fixed inset-x-4 top-20 mx-auto max-w-md rounded bg-white p-6"
        backdrop={(props) => (
          <div {...props} class="backdrop fixed inset-0 bg-black/20" />
        )}
        // Trigger the autoFocus behavior again whenever the warning dialog is
        // closed.
        autoFocusOnShow={!warningOpen()}
        open={postOpen()}
        onClose={(event) => {
          // If there's an unsaved post value, open the warning dialog instead
          // of closing the post dialog.
          if (value()) {
            event.preventDefault();
            setWarningOpen(true);
          } else {
            closePost();
          }
        }}
      >
        <Ariakit.DialogHeading hidden class="heading">
          Post
        </Ariakit.DialogHeading>
        <Ariakit.DialogDismiss class="button secondary dismiss" />

        <form
          class="form"
          onSubmit={(event) => {
            event.preventDefault();
            closePost();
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
          class="dialog warning-dialog fixed inset-x-4 top-32 z-50 mx-auto max-w-sm rounded bg-white p-6"
          backdrop={(props) => (
            <div {...props} class="backdrop fixed inset-0 bg-black/20" />
          )}
          open={warningOpen()}
          onClose={() => setWarningOpen(false)}
        >
          <Ariakit.DialogHeading class="heading">
            Save post?
          </Ariakit.DialogHeading>
          <Ariakit.DialogDescription>
            You can save this to send later from your drafts.
          </Ariakit.DialogDescription>
          <Ariakit.DialogDismiss class="button primary" onClick={closePost}>
            Save
          </Ariakit.DialogDismiss>
          <Ariakit.DialogDismiss class="button secondary" onClick={closePost}>
            Discard
          </Ariakit.DialogDismiss>
        </Ariakit.Dialog>
      </Ariakit.Dialog>
    </>
  );
}
