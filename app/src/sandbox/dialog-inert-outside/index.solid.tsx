import * as ak from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { dialog } from "@ariakit/ui/styles/dialog";
import { createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

const tasks = Array.from({ length: 40 }, (_, index) => `Task ${index + 1}`);

// A modal dialog that the page opens on its own, and that hands over to another
// modal dialog when the user saves.
function SettingsDialogs() {
  const settings = ak.createDialogStore();
  const saved = ak.createDialogStore();

  return (
    <>
      <ak.DialogDisclosure store={settings} {...styles(button)}>
        Open settings
      </ak.DialogDisclosure>
      <ak.Dialog
        store={settings}
        unmountOnHide
        {...styles(dialog, { class: "flex flex-col gap-3" })}
      >
        <ak.DialogHeading>Settings</ak.DialogHeading>
        <label class="flex flex-col gap-1">
          Name
          <input class="rounded border px-2 py-1" />
        </label>
        <ak.Button
          {...styles(button)}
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
        {...styles(dialog, { class: "flex flex-col gap-3" })}
      >
        <ak.DialogHeading>Saved</ak.DialogHeading>
        <ak.DialogDismiss {...styles(button)}>Done</ak.DialogDismiss>
      </ak.Dialog>
    </>
  );
}

// A modal dialog without a backdrop, so only `inert` keeps the pointer away
// from the page.
function FiltersDialog() {
  return (
    <ak.DialogProvider>
      <ak.DialogDisclosure {...styles(button)}>
        Open filters
      </ak.DialogDisclosure>
      <ak.Dialog
        backdrop={false}
        unmountOnHide
        {...styles(dialog, {
          $placement: "top-end",
          class: "flex flex-col gap-3",
        })}
      >
        <ak.DialogHeading>Filters</ak.DialogHeading>
        <ak.DialogDismiss {...styles(button)}>Apply</ak.DialogDismiss>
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
      <ak.DialogDisclosure {...styles(button)}>
        Open profile
      </ak.DialogDisclosure>
      <ak.Dialog<"form">
        render={
          editing()
            ? (props) => (
                <form {...props} onSubmit={(event) => event.preventDefault()} />
              )
            : undefined
        }
        {...styles(dialog, { class: "flex flex-col gap-3" })}
      >
        <ak.DialogHeading id={editing() ? "edit-profile" : "profile"}>
          Profile
        </ak.DialogHeading>
        <ak.DialogDescription>
          {editing() ? "Describe yourself." : "Your public information."}
        </ak.DialogDescription>
        {editing() ? (
          <label class="flex flex-col gap-1">
            Bio
            <input class="rounded border px-2 py-1" />
          </label>
        ) : (
          <p>No bio yet.</p>
        )}
        <ak.Button {...styles(button)} onClick={() => setEditing(true)}>
          Edit profile
        </ak.Button>
        <ak.DialogDismiss {...styles(button)}>Close</ak.DialogDismiss>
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
              {...styles(button)}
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
