import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

// A saved-views form on the page carries a name that collides with the member
// `getActiveElement` reads, so the document answers `activeElement` with the
// form instead of the focused control. `Dialog` remembers the element that
// opened it through that read, so focus has nowhere correct to return to.
export default function Example() {
  const dialog = Ariakit.createDialogStore();
  const [focusedElement, setFocusedElement] = createSignal("None");

  return (
    <main>
      <h1>Reports</h1>

      <form name="activeElement" aria-label="Saved views">
        <label>
          View name
          <input name="view" value="Last quarter" />
        </label>
      </form>

      {/* The named form makes `document.activeElement` answer with itself, so
          Playwright's `toBeFocused` can never pass on this page: it compares
          `getRootNode().activeElement` against the node. Focus is reported
          through the output below instead. `tabIndex` keeps Safari focusing the
          button on click, so all three projects exercise the same path. */}
      <button
        type="button"
        tabindex={0}
        onClick={dialog.show}
        onFocus={() => setFocusedElement("Edit report")}
      >
        Edit report
      </button>

      <Ariakit.Dialog store={dialog} modal={false} aria-label="Edit report">
        <Ariakit.DialogHeading>Edit report</Ariakit.DialogHeading>
        <button
          type="button"
          tabindex={0}
          onClick={dialog.hide}
          onFocus={() => setFocusedElement("Done")}
        >
          Done
        </button>
      </Ariakit.Dialog>

      <output aria-label="Focused element">{focusedElement()}</output>

      <EscapedFocusDialog />
    </main>
  );
}

// The app focuses the filter field at commit, before the dialog runs its own
// auto-focus, and the app hands focus straight to the help button outside the
// dialog. The delayed auto-focus must leave it there, and it reads the same
// colliding member to decide that.
function EscapedFocusDialog() {
  const dialog = Ariakit.createDialogStore();
  let helpRef: HTMLButtonElement | undefined;
  const [focusHistory, setFocusHistory] = createSignal<string[]>([]);

  const recordFocus = (name: string) => {
    setFocusHistory((history) => [...history, name]);
  };

  return (
    <>
      <Ariakit.DialogDisclosure store={dialog}>
        Filter reports
      </Ariakit.DialogDisclosure>

      <button
        type="button"
        ref={(element) => {
          helpRef = element;
        }}
        onFocus={() => recordFocus("help")}
      >
        Filter help
      </button>

      <output aria-label="Filter focus history">
        {focusHistory().join(" → ") || "none"}
      </output>

      {/* This panel stays open while the app moves focus elsewhere, so an
          outside focus must not close it. `unmountOnHide` is what makes the
          scenario reproducible: without it the field renders hidden on the
          first paint, so the initial focus call is a no-op and
          the dialog's own auto-focus is left to move focus for the first time,
          which is not the ordering under test. */}
      <Ariakit.Dialog
        store={dialog}
        aria-label="Filter reports"
        hideOnInteractOutside={false}
        modal={false}
        unmountOnHide
      >
        <Ariakit.DialogHeading>Filter reports</Ariakit.DialogHeading>
        <input
          aria-label="Filter query"
          ref={(element) => queueMicrotask(() => element.focus())}
          onFocusIn={() => {
            recordFocus("query");
            helpRef?.focus();
          }}
        />
      </Ariakit.Dialog>
    </>
  );
}
