import * as Ariakit from "@ariakit/solid";
import { createMemoryRouter } from "react-router";
import { createSignal, onCleanup } from "solid-js";
import "./style.css";

export default function Example() {
  // Use the router's data API so Solid owns the view. The memory history keeps
  // the example's routes independent of the page displaying it.
  const router = createMemoryRouter([{ path: "/" }, { path: "/post" }]);
  const [path, setPath] = createSignal(router.state.location.pathname);
  const unsubscribe = router.subscribe(({ location }) =>
    setPath(location.pathname),
  );
  onCleanup(() => {
    unsubscribe();
    router.dispose();
  });

  function close(event: Event) {
    event.preventDefault();
    void router.navigate("/");
  }

  return (
    <>
      <a
        href="/post"
        class="button"
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
            return;
          event.preventDefault();
          void router.navigate("/post");
        }}
      >
        Post
      </a>
      <Ariakit.Dialog
        open={path() === "/post"}
        onClose={close}
        unmountOnHide
        backdrop={(props) => <div {...props} class="backdrop" />}
        class="dialog"
      >
        <Ariakit.DialogDismiss class="button secondary dismiss" />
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
      </Ariakit.Dialog>
    </>
  );
}
