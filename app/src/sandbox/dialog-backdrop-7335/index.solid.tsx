import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

// The backdrop covers the viewport, so the dialogs need a stacking context of
// their own to stay above it.
const css = `
  .backdrop {
    background: rgb(0 0 0 / 0.4);
  }
  .backdrop-high {
    background: rgb(0 0 0 / 0.8);
  }
  .dialog {
    position: fixed;
    inset: 0.75rem;
    z-index: 50;
    margin: auto;
    display: flex;
    flex-direction: column;
    align-items: start;
    gap: 0.75rem;
    width: 20rem;
    height: fit-content;
    max-width: calc(100vw - 1.5rem);
    border-radius: 1rem;
    background: white;
    color: black;
    padding: 1.5rem;
  }
`;

export default function Example() {
  return (
    <div>
      <style>{css}</style>
      {/*
        Dimming the background is an appearance setting the user changes while
        the dialog stays open, so the draft they typed and the state their
        attachments hold have to survive it.
        https://github.com/ariakit/ariakit/issues/7335
      */}
      <ComposeDialog />
      {/*
        The same setting on an inline, non-modal dialog.
        https://github.com/ariakit/ariakit/issues/7335
      */}
      <QuickNoteDialog />
    </div>
  );
}

function ComposeDialog() {
  const [dimmed, setDimmed] = createSignal(true);
  const [highContrast, setHighContrast] = createSignal(false);

  return (
    <Ariakit.DialogProvider>
      <Ariakit.DialogDisclosure>Compose</Ariakit.DialogDisclosure>
      <Ariakit.Dialog
        class="dialog"
        backdrop={
          dimmed()
            ? (props) => (
                <div
                  {...props}
                  class={highContrast() ? "backdrop backdrop-high" : "backdrop"}
                />
              )
            : false
        }
      >
        <Ariakit.DialogHeading>Compose</Ariakit.DialogHeading>
        <label>
          Message <input type="text" />
        </label>
        <Attachments />
        <DimBackground checked={dimmed()} onChange={setDimmed} />
        {/*
          Turning this on keeps the backdrop truthy, which is the control that
          separates the falsy/truthy boundary from an ordinary re-render.
        */}
        <label>
          <input
            type="checkbox"
            checked={highContrast()}
            onChange={(event) => setHighContrast(event.currentTarget.checked)}
          />{" "}
          High contrast backdrop
        </label>
        <Ariakit.DialogDismiss>Send</Ariakit.DialogDismiss>
      </Ariakit.Dialog>
    </Ariakit.DialogProvider>
  );
}

function QuickNoteDialog() {
  const [dimmed, setDimmed] = createSignal(true);

  return (
    <Ariakit.DialogProvider>
      <Ariakit.DialogDisclosure>Quick note</Ariakit.DialogDisclosure>
      <Ariakit.Dialog
        modal={false}
        portal={false}
        class="dialog"
        backdrop={
          dimmed() ? (props) => <div {...props} class="backdrop" /> : false
        }
      >
        <Ariakit.DialogHeading>Quick note</Ariakit.DialogHeading>
        <label>
          Note <input type="text" />
        </label>
        <Attachments />
        <DimBackground checked={dimmed()} onChange={setDimmed} />
        <Ariakit.DialogDismiss>Save</Ariakit.DialogDismiss>
      </Ariakit.Dialog>
    </Ariakit.DialogProvider>
  );
}

interface DimBackgroundProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
}

// The setting lives above the dialog, the way an application preference does,
// so it outlives the dialog's subtree and can't be what the assertions measure.
function DimBackground(props: DimBackgroundProps) {
  return (
    <label>
      <input
        type="checkbox"
        checked={props.checked}
        onChange={(event) => props.onChange(event.currentTarget.checked)}
      />{" "}
      Dim the background
    </label>
  );
}

// The count lives in a child of the dialog, so it survives only when the
// dialog's subtree is preserved rather than recreated.
function Attachments() {
  const [count, setCount] = createSignal(0);

  return (
    <div>
      <button type="button" onClick={() => setCount((value) => value + 1)}>
        Add attachment
      </button>{" "}
      <span role="status">Attachments: {count()}</span>
    </div>
  );
}
