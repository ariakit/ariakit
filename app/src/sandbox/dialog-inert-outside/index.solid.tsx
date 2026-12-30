import * as ak from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { dialog } from "@ariakit/ui/styles/dialog";
import { createSignal } from "solid-js";

const tasks = Array.from({ length: 40 }, (_, index) => `Task ${index + 1}`);

// A modal dialog that the page opens on its own, and that hands over to another
// modal dialog when the user saves.
function SettingsDialogs() {
  const settings = ak.createDialogStore();
  const saved = ak.createDialogStore();
  return (
    <>
      <ak.DialogDisclosure store={settings} {...button.html()}>
        Open settings
      </ak.DialogDisclosure>
      <ak.Dialog
        store={settings}
        unmountOnHide
        {...dialog.html({ class: "flex flex-col gap-3" })}
      >
        <ak.DialogHeading>Settings</ak.DialogHeading>
        <label class="flex flex-col gap-1">
          Name
          <input class="rounded border px-2 py-1" />
        </label>
        <ak.Button
          {...button.html()}
          onClick={() => {
            settings.hide();
            saved.show();
          }}
        >
          Save
        </ak.Button>
      </ak.Dialog>
      <ak.Dialog
        store={saved}
        unmountOnHide
        {...dialog.html({ class: "flex flex-col gap-3" })}
      >
        <ak.DialogHeading>Saved</ak.DialogHeading>
        <ak.DialogDismiss {...button.html()}>Done</ak.DialogDismiss>
      </ak.Dialog>
    </>
  );
}

// A modal dialog without a backdrop, so only `inert` keeps the pointer away
// from the page.
function FiltersDialog() {
  return (
    <ak.DialogProvider>
      <ak.DialogDisclosure {...button.html()}>Open filters</ak.DialogDisclosure>
      <ak.Dialog
        backdrop={false}
        unmountOnHide
        {...dialog.html({
          $placement: "top-end",
          class: "flex flex-col gap-3",
        })}
      >
        <ak.DialogHeading>Filters</ak.DialogHeading>
        <ak.DialogDismiss {...button.html()}>Apply</ak.DialogDismiss>
      </ak.Dialog>
    </ak.DialogProvider>
  );
}

// A modal dialog that turns into a form while it's open, which replaces its
// element. It stays mounted when it closes, so it keeps its id when it opens
// again.
function ProfileDialog() {
  const [editing, setEditing] = createSignal(false);
  return (
    <ak.DialogProvider>
      <ak.DialogDisclosure {...button.html()}>Open profile</ak.DialogDisclosure>
      <ak.Dialog<"form">
        render={
          editing()
            ? (props) => (
                <form {...props} onSubmit={(event) => event.preventDefault()} />
              )
            : undefined
        }
        {...dialog.html({ class: "flex flex-col gap-3" })}
      >
        <ak.DialogHeading>Profile</ak.DialogHeading>
        {editing() ? (
          <label class="flex flex-col gap-1">
            Bio
            <input class="rounded border px-2 py-1" />
          </label>
        ) : (
          <p>No bio yet.</p>
        )}
        <ak.Button {...button.html()} onClick={() => setEditing(true)}>
          Edit profile
        </ak.Button>
        <ak.DialogDismiss {...button.html()}>Close</ak.DialogDismiss>
      </ak.Dialog>
    </ak.DialogProvider>
  );
}

export default function Example() {
  const [completed, setCompleted] = createSignal(0);
  return (
    <div class="flex flex-col items-start gap-3">
      <div class="flex gap-2">
        <SettingsDialogs />
        <FiltersDialog />
        <ProfileDialog />
      </div>
      <div role="status">Completed tasks: {completed()}</div>
      <ul class="flex flex-col gap-1">
        {tasks.map((task) => (
          <li>
            <ak.Button
              {...button.html()}
              onClick={() => setCompleted((count) => count + 1)}
            >
              Complete {task}
            </ak.Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
