import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import {
  comboboxInput,
  comboboxItem,
  comboboxList,
} from "@ariakit/ui/styles/combobox";
import { dialog } from "@ariakit/ui/styles/dialog";
import { StrictMode, useState } from "react";

const pages = ["Calendar", "Inbox", "Projects"];

interface Task {
  id: number;
  title: string;
}

interface CreateTaskItemProps {
  onCreate: (title: string) => void;
}

// Reads what the user typed from the store of the provider, so it registers in
// the same store as the other items. TODO: Pass the store of the page to the
// item again once this is fixed.
// https://github.com/ariakit/ariakit/issues/9025
function CreateTaskItem({ onCreate }: CreateTaskItemProps) {
  const combobox = ak.useComboboxContext();
  const title = ak.useStoreState(combobox, "value") || "Untitled";
  return (
    <ak.ComboboxItem
      hideOnClick
      focusOnHover
      onClick={() => onCreate(title)}
      {...comboboxItem.jsx()}
    >
      Create task “{title}”
    </ak.ComboboxItem>
  );
}

/**
 * A command menu that unmounts when it closes, while the page keeps its store.
 */
function CommandMenu() {
  const [page, setPage] = useState("Inbox");
  const [tasks, setTasks] = useState<Task[]>([]);
  const menu = ak.useDialogStore();
  const combobox = ak.useComboboxStore({
    disclosure: menu,
    resetValueOnHide: true,
  });
  const createTask = (title: string) => {
    setTasks([...tasks, { id: tasks.length, title }]);
  };
  const search = ak.useStoreState(combobox, "value").toLowerCase();
  const matches = pages.filter((name) => name.toLowerCase().includes(search));
  return (
    <section className="grid justify-items-start gap-2">
      <h2>{page}</h2>
      <ak.DialogDisclosure store={menu} {...button.jsx()}>
        Open command menu
      </ak.DialogDisclosure>
      <ul aria-label="Tasks">
        {tasks.map((task) => (
          <li key={task.id}>{task.title}</li>
        ))}
      </ul>
      <ak.Dialog
        store={menu}
        unmountOnHide
        aria-label="Command menu"
        {...dialog.jsx({ className: "grid gap-2" })}
      >
        <ak.ComboboxProvider store={combobox}>
          <ak.Combobox
            autoSelect
            aria-label="Command"
            placeholder="Create a task or go to a page"
            {...comboboxInput.jsx()}
          />
          <ak.ComboboxList {...comboboxList.jsx()}>
            <CreateTaskItem onCreate={createTask} />
            {matches.map((name) => (
              <ak.ComboboxItem
                key={name}
                hideOnClick
                focusOnHover
                onClick={() => setPage(name)}
                {...comboboxItem.jsx()}
              >
                Go to {name}
              </ak.ComboboxItem>
            ))}
          </ak.ComboboxList>
        </ak.ComboboxProvider>
      </ak.Dialog>
    </section>
  );
}

/** A toolbar that the page can hide. */
function HideableToolbar() {
  const toolbar = ak.useToolbarStore();
  const [visible, setVisible] = useState(true);
  return (
    <section className="grid justify-items-start gap-2">
      <ak.Button {...button.jsx()} onClick={() => setVisible(!visible)}>
        {visible ? "Hide formatting" : "Show formatting"}
      </ak.Button>
      {visible && (
        <ak.Toolbar
          store={toolbar}
          aria-label="Formatting"
          className="flex gap-2"
        >
          {/* TODO: Pass the store to only this item again once this is fixed.
          https://github.com/ariakit/ariakit/issues/9025 */}
          <ak.ToolbarItem {...button.jsx()}>Bold</ak.ToolbarItem>
          <ak.ToolbarItem {...button.jsx()}>Italic</ak.ToolbarItem>
        </ak.Toolbar>
      )}
    </section>
  );
}

/** A toolbar that stays on the page while one of its items unmounts. */
function CollapsibleToolbar() {
  const toolbar = ak.useToolbarStore();
  const [canUndo, setCanUndo] = useState(true);
  return (
    <section className="grid justify-items-start gap-2">
      <ak.Button {...button.jsx()} onClick={() => setCanUndo(false)}>
        Clear history
      </ak.Button>
      <ak.Toolbar store={toolbar} aria-label="History" className="flex gap-2">
        {/* TODO: Pass the store to only this item again once this is fixed.
        https://github.com/ariakit/ariakit/issues/9025 */}
        {canUndo && <ak.ToolbarItem {...button.jsx()}>Undo</ak.ToolbarItem>}
        <ak.ToolbarItem {...button.jsx()}>Save</ak.ToolbarItem>
        <ak.ToolbarItem {...button.jsx()}>Share</ak.ToolbarItem>
      </ak.Toolbar>
    </section>
  );
}

/** Shows the toolbar only after the user asks for it. */
function HistorySection() {
  const [visible, setVisible] = useState(false);
  if (visible) return <CollapsibleToolbar />;
  return (
    <ak.Button
      {...button.jsx({ className: "justify-self-start" })}
      onClick={() => setVisible(true)}
    >
      Show history
    </ak.Button>
  );
}

// Reproduces https://github.com/ariakit/ariakit/issues/9025: the page keeps the
// store of a composite while its items unmount.
export default function Example() {
  return (
    <main className="grid gap-6 p-8">
      <CommandMenu />
      <HideableToolbar />
      {/* Strict Mode runs the effects of new components twice, so the store of
      the toolbar stops and starts again when it mounts. React skips this for
      the components that mount along with a nested StrictMode. */}
      <StrictMode>
        <HistorySection />
      </StrictMode>
    </main>
  );
}
