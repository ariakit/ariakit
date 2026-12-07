import * as Ariakit from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { dialog, dialogHeading } from "@ariakit/ui/styles/dialog";

// Reproduces https://github.com/ariakit/ariakit/issues/8659: a theme picker in
// a modal dialog sets a CSS custom property on the body element while the
// dialog is open. The fullscreen preview doesn't overflow, so the scroll lock
// hides the body overflow. Closing the dialog must release the lock and keep
// the new accent.
export default function Example() {
  return (
    <div className="flex flex-col items-start gap-3 p-8">
      {/* An inline style, so that happy-dom, which doesn't load the page CSS,
          resolves the accent color too. */}
      <p style={{ color: "var(--accent)" }}>Accent preview</p>
      <Ariakit.DialogProvider>
        <Ariakit.DialogDisclosure {...button.jsx()}>
          Open settings
        </Ariakit.DialogDisclosure>
        <Ariakit.Dialog {...dialog.jsx({ className: "gap-3" })}>
          <Ariakit.DialogHeading {...dialogHeading.jsx()}>
            Settings
          </Ariakit.DialogHeading>
          <Ariakit.Button
            {...button.jsx()}
            onClick={() => {
              // TODO: Set the accent on document.body again after
              // https://github.com/ariakit/ariakit/issues/8659 is fixed. Until
              // then, the scroll lock drops body styles that change while the
              // dialog is open, but it keeps other inline styles on the html
              // element.
              document.documentElement.style.setProperty(
                "--accent",
                "rgb(220, 38, 38)",
              );
            }}
          >
            Use red accent
          </Ariakit.Button>
          <Ariakit.DialogDismiss {...button.jsx()}>Close</Ariakit.DialogDismiss>
        </Ariakit.Dialog>
      </Ariakit.DialogProvider>
    </div>
  );
}
