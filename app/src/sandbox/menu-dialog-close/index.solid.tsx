import * as Ariakit from "@ariakit/solid";
import { createSignal, createEffect } from "solid-js";

export default function Example() {
  const [open, setOpen] = createSignal(false);

  // Allow opening the dialog programmatically via F2 (for testing that
  // programmatic opens don't use stale mousedown data as disclosure).
  createEffect(
    () => true,
    () => {
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === "F2") {
          event.preventDefault();
          setOpen(true);
        }
      };
      document.addEventListener("keydown", onKeyDown);
      return () => document.removeEventListener("keydown", onKeyDown);
    },
  );

  return (
    <>
      <p>Non-interactive text</p>
      <Ariakit.Button onClick={() => setOpen(true)}>Open dialog</Ariakit.Button>
      <Ariakit.Dialog
        open={open()}
        onClose={() => setOpen(false)}
        backdrop={(props) => (
          <div {...props} style={{ position: "fixed", inset: "0px" }} />
        )}
        style={{ position: "fixed", inset: "16px" }}
      >
        <Ariakit.DialogHeading>Dialog</Ariakit.DialogHeading>
        <p>Content</p>
        <Ariakit.MenuProvider>
          <Ariakit.MenuButton>Menu</Ariakit.MenuButton>
          <Ariakit.Menu portal>
            <Ariakit.MenuItem>Item 1</Ariakit.MenuItem>
            <Ariakit.MenuItem>Item 2</Ariakit.MenuItem>
            <Ariakit.MenuItem>Item 3</Ariakit.MenuItem>
          </Ariakit.Menu>
        </Ariakit.MenuProvider>
      </Ariakit.Dialog>
    </>
  );
}
