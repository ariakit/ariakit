import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

export default function Example() {
  const [open, setOpen] = createSignal(false);
  const [includePreview, setIncludePreview] = createSignal(false);
  const [previewOpen, setPreviewOpen] = createSignal(false);

  const close = (event?: Event) => {
    event?.preventDefault();
    setOpen(false);
    setPreviewOpen(false);
  };

  return (
    <>
      <label>
        <input
          type="checkbox"
          tabindex={0}
          checked={includePreview()}
          onChange={(event) => setIncludePreview(event.currentTarget.checked)}
        />
        Include preview
      </label>
      <a
        href="/post"
        class="button"
        onClick={(event) => {
          event.preventDefault();
          setPreviewOpen(includePreview());
          setOpen(true);
        }}
      >
        Post
      </a>
      <Ariakit.Dialog
        open={open()}
        onClose={close}
        backdrop={(props) => (
          <div
            {...props}
            class="fixed inset-0 bg-black/20"
            data-testid="backdrop"
          />
        )}
        class="fixed inset-x-4 top-20 mx-auto max-w-md rounded bg-white p-4"
      >
        <Ariakit.DialogDismiss<"a">
          class="button secondary dismiss"
          render={(props) => <a {...props} href="/" />}
          onClick={close}
        />
        <Ariakit.DialogHeading hidden>Post</Ariakit.DialogHeading>
        <form class="form" onSubmit={close}>
          <label>
            <Ariakit.VisuallyHidden>Post</Ariakit.VisuallyHidden>
            <Ariakit.Focusable<"textarea">
              autoFocus
              class="input"
              render={(props) => (
                <textarea {...props} placeholder="What's happening?" rows={5} />
              )}
            />
          </label>
          <Ariakit.Button type="submit" class="button primary">
            Post
          </Ariakit.Button>
        </form>
        <Ariakit.HovercardProvider
          open={previewOpen()}
          setOpen={setPreviewOpen}
        >
          <Ariakit.HovercardAnchor<"div">
            render={(props) => <div {...props} />}
          >
            Preview anchor
          </Ariakit.HovercardAnchor>
          <Ariakit.Hovercard
            role="presentation"
            focusable={false}
            hideOnEscape={false}
            hideOnInteractOutside={false}
            unmountOnHide
            updatePosition={() => {}}
            render={(props) => <Ariakit.Role.div {...props} id={undefined} />}
            getPersistentElements={() => document.getElementsByTagName("body")}
          >
            Feature preview
          </Ariakit.Hovercard>
        </Ariakit.HovercardProvider>
      </Ariakit.Dialog>
    </>
  );
}
