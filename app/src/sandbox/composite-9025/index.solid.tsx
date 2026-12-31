import * as ak from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import {
  comboboxInput,
  comboboxItem,
  comboboxList,
} from "@ariakit/ui/styles/combobox";
import { dialog } from "@ariakit/ui/styles/dialog";
import { createSignal, For, Show } from "solid-js";
import { styles } from "../styles.solid.ts";

const pages = ["Calendar", "Inbox", "Projects"];
const inputProps = styles(comboboxInput);

interface Task {
  id: number;
  title: string;
}

interface CreateTaskItemProps {
  store: ak.ComboboxStore;
  onCreate: (title: string) => void;
}

// Reads what the user typed, so it receives the store that the page creates.
// The other items use the store of the provider, which extends it.
function CreateTaskItem({ store, onCreate }: CreateTaskItemProps) {
  const value = ak.useStoreState(store, "value");
  const title = () => value() || "Untitled";

  return (
    <ak.ComboboxItem
      store={store}
      hideOnClick
      focusOnHover
      onClick={() => onCreate(title())}
      {...styles(comboboxItem)}
    >
      Create task “{title()}”
    </ak.ComboboxItem>
  );
}

/**
 * A command menu that unmounts when it closes, while the page keeps its store.
 */
function CommandMenu() {
  const [page, setPage] = createSignal("Inbox");
  const [tasks, setTasks] = createSignal<Task[]>([]);
  const menu = ak.createDialogStore();
  const combobox = ak.createComboboxStore({
    disclosure: menu,
    resetValueOnHide: true,
  });

  const createTask = (title: string) => {
    setTasks((tasks) => [...tasks, { id: tasks.length, title }]);
  };

  const search = ak.useStoreState(combobox, "value");
  const matches = () =>
    pages.filter((name) => name.toLowerCase().includes(search().toLowerCase()));

  return (
    <section class="grid justify-items-start gap-2">
      <h2>{page()}</h2>
      <ak.DialogDisclosure store={menu} {...styles(button)}>
        Open command menu
      </ak.DialogDisclosure>
      <ul aria-label="Tasks">
        <For each={tasks()}>{(task) => <li>{task.title}</li>}</For>
      </ul>
      <ak.Dialog
        store={menu}
        unmountOnHide
        aria-label="Command menu"
        {...styles(dialog, { class: "grid gap-2" })}
      >
        <ak.ComboboxProvider<ak.ComboboxStoreState["selectedValue"]>
          store={combobox}
        >
          <ak.Combobox
            autoSelect
            aria-label="Command"
            placeholder="Create a task or go to a page"
            {...inputProps}
          />
          <ak.ComboboxList {...styles(comboboxList)}>
            <CreateTaskItem store={combobox} onCreate={createTask} />
            <For each={matches()}>
              {(name) => (
                <ak.ComboboxItem
                  hideOnClick
                  focusOnHover
                  onClick={() => setPage(name)}
                  {...styles(comboboxItem)}
                >
                  Go to {name}
                </ak.ComboboxItem>
              )}
            </For>
          </ak.ComboboxList>
        </ak.ComboboxProvider>
      </ak.Dialog>
    </section>
  );
}

/** A toolbar that the page can hide, with one item that receives the store. */
function HideableToolbar() {
  const toolbar = ak.createToolbarStore();
  const [visible, setVisible] = createSignal(true);

  return (
    <section class="grid justify-items-start gap-2">
      <ak.Button {...styles(button)} onClick={() => setVisible(!visible())}>
        {visible() ? "Hide formatting" : "Show formatting"}
      </ak.Button>
      {visible() && (
        <ak.Toolbar store={toolbar} aria-label="Formatting" class="flex gap-2">
          <ak.ToolbarItem store={toolbar} {...styles(button)}>
            Bold
          </ak.ToolbarItem>
          <ak.ToolbarItem {...styles(button)}>Italic</ak.ToolbarItem>
        </ak.Toolbar>
      )}
    </section>
  );
}

/** A toolbar that stays on the page while one of its items unmounts. */
function CollapsibleToolbar() {
  const toolbar = ak.createToolbarStore();
  const [canUndo, setCanUndo] = createSignal(true);

  return (
    <section class="grid justify-items-start gap-2">
      <ak.Button {...styles(button)} onClick={() => setCanUndo(false)}>
        Clear history
      </ak.Button>
      <ak.Toolbar store={toolbar} aria-label="History" class="flex gap-2">
        {canUndo() && (
          <ak.ToolbarItem store={toolbar} {...styles(button)}>
            Undo
          </ak.ToolbarItem>
        )}
        <ak.ToolbarItem {...styles(button)}>Save</ak.ToolbarItem>
        <ak.ToolbarItem {...styles(button)}>Share</ak.ToolbarItem>
      </ak.Toolbar>
    </section>
  );
}

/** Shows the toolbar only after the user asks for it. */
function HistorySection() {
  const [visible, setVisible] = createSignal(false);

  return (
    <Show
      when={visible()}
      fallback={
        <ak.Button
          {...styles(button, { class: "justify-self-start" })}
          onClick={() => setVisible(true)}
        >
          Show history
        </ak.Button>
      }
    >
      <CollapsibleToolbar />
    </Show>
  );
}

// Reproduces https://github.com/ariakit/ariakit/issues/9025: some items of a
// composite receive the store of the page, and the others use the store of the
// provider or toolbar, which extends it.
export default function Example() {
  return (
    <main class="grid gap-6 p-8">
      <CommandMenu />
      <HideableToolbar />
      <HistorySection />
    </main>
  );
}
