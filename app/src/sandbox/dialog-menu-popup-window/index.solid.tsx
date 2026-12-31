import * as Ariakit from "@ariakit/solid";
import { Portal } from "@solidjs/web";
import { createEffect, createSignal, Show } from "solid-js";

function Menu() {
  return (
    <Ariakit.MenuProvider>
      <Ariakit.MenuButton>Actions</Ariakit.MenuButton>
      <Ariakit.Menu gutter={8}>
        <Ariakit.MenuItem>Edit</Ariakit.MenuItem>
        <Ariakit.MenuItem>Share</Ariakit.MenuItem>
        <Ariakit.MenuItem>Delete</Ariakit.MenuItem>
      </Ariakit.Menu>
    </Ariakit.MenuProvider>
  );
}

// A plain button opens the dialog, so no disclosure element tells the dialog
// which document it's in.
function SettingsDialog() {
  const [open, setOpen] = createSignal(false);

  return (
    <>
      {/*
       * The popup has a separate document from Solid's delegated listeners.
       */}
      <button
        ref={(button) => button.addEventListener("click", () => setOpen(true))}
      >
        Open settings
      </button>
      <Ariakit.Dialog
        open={open()}
        onClose={() => setOpen(false)}
        unmountOnHide
      >
        <Ariakit.DialogHeading>Settings</Ariakit.DialogHeading>
        <Ariakit.DialogDismiss />
      </Ariakit.Dialog>
    </>
  );
}

function createPopoutWindow() {
  const [popoutWindow, setPopoutWindow] = createSignal<Window | null>(null);

  const open = () => {
    const popout = window.open("about:blank", "_popout", "popup");
    if (!popout) return;

    // Copy stylesheets from the parent window to the popup
    for (const sheet of document.styleSheets) {
      try {
        const style = popout.document.createElement("style");
        for (const rule of sheet.cssRules) {
          style.appendChild(popout.document.createTextNode(rule.cssText));
        }
        popout.document.head.appendChild(style);
      } catch {
        // Ignore cross-origin stylesheet errors
      }
    }

    setPopoutWindow(popout);
  };

  createEffect(popoutWindow, (popoutWindow) => {
    if (!popoutWindow) return;
    const onClose = () => setPopoutWindow(null);
    popoutWindow.addEventListener("unload", onClose);
    return () => popoutWindow.removeEventListener("unload", onClose);
  });

  return { open, window: popoutWindow };
}

// The popups render in a popup window through a Solid portal from the page.
export default function Example() {
  const popout = createPopoutWindow();

  return (
    <>
      <button onClick={popout.open}>Open popout window</button>
      <Show when={popout.window()} keyed>
        {(popup) => (
          <Portal mount={popup.document.body}>
            <Menu />
            <SettingsDialog />
          </Portal>
        )}
      </Show>
    </>
  );
}
