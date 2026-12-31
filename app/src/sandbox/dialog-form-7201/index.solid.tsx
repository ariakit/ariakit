import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

interface CoverageDialogProps {
  label: string;
  withDocumentField: boolean;
}

// A benefits form names its controls after what they collect, and both `self`
// and `document` below collide with a member the realm helpers read from the
// form itself.
// https://github.com/ariakit/ariakit/issues/7201
function CoverageDialog({ label, withDocumentField }: CoverageDialogProps) {
  const [open, setOpen] = createSignal(false);
  return (
    <div>
      {/* A plain button rather than `DialogDisclosure`, so the dialog has to
          resolve its own disclosure from the active element when it opens.
          `tabIndex` keeps Safari focusing the button on click. */}
      <button tabindex={0} onClick={() => setOpen(true)}>
        {label}
      </button>
      <Ariakit.Dialog<"form">
        open={open()}
        onClose={() => setOpen(false)}
        render={(props) => <form {...props} />}
        class="fixed inset-x-4 top-20 mx-auto flex max-w-md flex-col gap-3 rounded bg-white p-6"
      >
        <Ariakit.DialogHeading>{label}</Ariakit.DialogHeading>
        <label>
          <input type="checkbox" name="self" />
          This coverage is for me
        </label>
        {withDocumentField ? (
          <label>
            Proof of eligibility
            <input name="document" />
          </label>
        ) : null}
        <Ariakit.DialogDismiss>Cancel</Ariakit.DialogDismiss>
      </Ariakit.Dialog>
    </div>
  );
}

export default function Example() {
  return (
    <main>
      <h1>Coverage forms</h1>
      <CoverageDialog label="Add coverage" withDocumentField={false} />
      <CoverageDialog label="Add coverage with proof" withDocumentField />
    </main>
  );
}
