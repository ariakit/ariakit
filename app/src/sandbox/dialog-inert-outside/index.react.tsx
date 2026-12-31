import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { dialog } from "@ariakit/ui/styles/dialog";
import { useState } from "react";

const tasks = Array.from({ length: 40 }, (_, index) => `Task ${index + 1}`);

// A modal dialog that the page opens on its own, and that hands over to another
// modal dialog when the user saves.
function SettingsDialogs() {
  const settings = ak.useDialogStore();
  const saved = ak.useDialogStore();
  return (
    <>
      <ak.DialogDisclosure store={settings} {...button.jsx()}>
        Open settings
      </ak.DialogDisclosure>
      <ak.Dialog
        store={settings}
        unmountOnHide
        {...dialog.jsx({ className: "flex flex-col gap-3" })}
      >
        <ak.DialogHeading>Settings</ak.DialogHeading>
        <label className="flex flex-col gap-1">
          Name
          <input className="rounded border px-2 py-1" />
        </label>
        <ak.Button
          {...button.jsx()}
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
        {...dialog.jsx({ className: "flex flex-col gap-3" })}
      >
        <ak.DialogHeading>Saved</ak.DialogHeading>
        <ak.DialogDismiss {...button.jsx()}>Done</ak.DialogDismiss>
      </ak.Dialog>
    </>
  );
}

// A modal dialog without a backdrop, so only `inert` keeps the pointer away
// from the page.
function FiltersDialog() {
  return (
    <ak.DialogProvider>
      <ak.DialogDisclosure {...button.jsx()}>Open filters</ak.DialogDisclosure>
      <ak.Dialog
        backdrop={false}
        unmountOnHide
        {...dialog.jsx({
          $placement: "top-end",
          className: "flex flex-col gap-3",
        })}
      >
        <ak.DialogHeading>Filters</ak.DialogHeading>
        <ak.DialogDismiss {...button.jsx()}>Apply</ak.DialogDismiss>
      </ak.Dialog>
    </ak.DialogProvider>
  );
}

// A modal dialog that turns into a form while it's open, which replaces its
// element. It stays mounted when it closes, so it keeps its id when it opens
// again.
function ProfileDialog() {
  const [editing, setEditing] = useState(false);
  return (
    <ak.DialogProvider>
      <ak.DialogDisclosure {...button.jsx()}>Open profile</ak.DialogDisclosure>
      <ak.Dialog
        render={
          editing ? (
            <form onSubmit={(event) => event.preventDefault()} />
          ) : (
            <div />
          )
        }
        {...dialog.jsx({ className: "flex flex-col gap-3" })}
      >
        <ak.DialogHeading id={editing ? "edit-profile" : "profile"}>
          Profile
        </ak.DialogHeading>
        <ak.DialogDescription>
          {editing ? "Describe yourself." : "Your public information."}
        </ak.DialogDescription>
        {editing ? (
          <label className="flex flex-col gap-1">
            Bio
            <input className="rounded border px-2 py-1" />
          </label>
        ) : (
          <p>No bio yet.</p>
        )}
        <ak.Button {...button.jsx()} onClick={() => setEditing(true)}>
          Edit profile
        </ak.Button>
        <ak.DialogDismiss {...button.jsx()}>Close</ak.DialogDismiss>
      </ak.Dialog>
    </ak.DialogProvider>
  );
}

export default function Example() {
  const [completed, setCompleted] = useState(0);
  return (
    <div className="flex flex-col items-start gap-3">
      <div className="flex gap-2">
        <SettingsDialogs />
        <FiltersDialog />
        <ProfileDialog />
      </div>
      <div role="status">Completed tasks: {completed}</div>
      <ul className="flex flex-col gap-1">
        {tasks.map((task) => (
          <li key={task}>
            <ak.Button
              {...button.jsx()}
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
