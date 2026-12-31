import * as ak from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { option } from "@ariakit/ui/styles/option";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";
import type { Component } from "solid-js";
import { createSignal, Loading } from "solid-js";
import { styles } from "../styles.solid.ts";

// The id of each menu button includes the current task, so it changes while the
// buttons and the menus stay in the page.
function TaskMenus() {
  const [task, setTask] = createSignal(1);

  return (
    <div class="flex gap-2">
      <ak.MenuProvider>
        <ak.MenuButton
          id={`task-${task()}-status`}
          {...styles(popoverDisclosure)}
        >
          Status
        </ak.MenuButton>
        <ak.Menu gutter={4} {...styles(popover)}>
          <ak.MenuItem {...styles(option)}>Open</ak.MenuItem>
          <ak.MenuItem {...styles(option)}>Closed</ak.MenuItem>
        </ak.Menu>
      </ak.MenuProvider>
      <ak.MenuProvider>
        <ak.MenuButton
          id={`task-${task()}-reviewers`}
          {...styles(popoverDisclosure)}
        >
          Reviewers
        </ak.MenuButton>
        <ak.Menu
          gutter={4}
          {...styles(popover)}
          render={(props) => (
            <div {...props} aria-label={`People who review task ${task()}`} />
          )}
        >
          <ak.MenuItem {...styles(option)}>Add</ak.MenuItem>
          <ak.MenuItem {...styles(option)}>Remove</ak.MenuItem>
        </ak.Menu>
      </ak.MenuProvider>
      <ak.MenuProvider>
        <ak.MenuButton
          id={`task-${task()}-priority`}
          {...styles(popoverDisclosure)}
        >
          Priority
        </ak.MenuButton>
        <ak.Menu
          gutter={4}
          {...styles(popover)}
          render={(props) => (
            <div
              {...props}
              // The menu sets aria-labelledby only when it finds no label.
              aria-label={props["aria-labelledby"] && "Task priority"}
            />
          )}
        >
          <ak.MenuItem {...styles(option)}>High</ak.MenuItem>
          <ak.MenuItem {...styles(option)}>Low</ak.MenuItem>
        </ak.Menu>
      </ak.MenuProvider>
      <ak.Button {...styles(button)} onClick={() => setTask(task() + 1)}>
        Next task
      </ak.Button>
    </div>
  );
}

function InvoiceMenuButton() {
  const [saved, setSaved] = createSignal(false);

  return (
    <>
      <ak.MenuButton
        id={saved() ? "invoice-1-actions" : "invoice-draft-actions"}
        {...styles(popoverDisclosure)}
      >
        Invoice actions
      </ak.MenuButton>
      <ak.Button {...styles(button)} onClick={() => setSaved(true)}>
        Save invoice
      </ak.Button>
    </>
  );
}

// Only the component with the menu button renders again when the invoice gets
// its id.
function InvoiceMenu() {
  return (
    <div class="flex gap-2">
      <ak.MenuProvider>
        <InvoiceMenuButton />
        <ak.Menu gutter={4} hideOnInteractOutside={false} {...styles(popover)}>
          <ak.MenuItem {...styles(option)}>Send</ak.MenuItem>
          <ak.MenuItem {...styles(option)}>Print</ak.MenuItem>
        </ak.Menu>
      </ak.MenuProvider>
    </div>
  );
}

// Any element can become the disclosure of an open menu, also one without an
// id.
function ReplacedButtonMenu() {
  const menu = ak.createMenuStore();
  const disclosureElement = ak.useStoreState(menu, "disclosureElement");

  return (
    <div class="flex gap-2">
      <ak.MenuButton
        id="initial-disclosure"
        store={menu}
        {...styles(popoverDisclosure)}
      >
        Initial disclosure
      </ak.MenuButton>
      <button
        type="button"
        {...styles(button)}
        onClick={(event) => menu.setDisclosureElement(event.currentTarget)}
      >
        Replacement disclosure
      </button>
      <ak.Menu
        store={menu}
        gutter={4}
        hideOnInteractOutside={false}
        {...styles(popover)}
      >
        <ak.MenuItem {...styles(option)}>Edit</ak.MenuItem>
      </ak.Menu>
      <output aria-label="Current disclosure">
        {disclosureElement()?.textContent}
      </output>
    </div>
  );
}

function FolderMenu() {
  const inbox = ak.createMenuStore();
  const archive = ak.createMenuStore({ defaultOpen: true });
  const [archived, setArchived] = createSignal(false);
  const [inline, setInline] = createSignal(false);

  return (
    <section aria-label="Folders" class="flex gap-4">
      <label>
        <input
          type="checkbox"
          checked={archived()}
          onChange={() => setArchived(!archived())}
        />
        Use archive
      </label>
      <label>
        <input
          type="checkbox"
          checked={inline()}
          onChange={() => setInline(!inline())}
        />
        Keep menu in panel
      </label>
      <ak.MenuProvider store={archived() ? archive : inbox}>
        <ak.MenuButton {...styles(popoverDisclosure)}>
          {archived() ? "Archive" : "Inbox"}
          <ak.MenuButtonArrow />
        </ak.MenuButton>
        <ak.Menu
          {...styles(popover)}
          portal={!inline()}
          hideOnInteractOutside={false}
          unmountOnHide
        >
          <ak.MenuItem {...styles(option)}>New folder</ak.MenuItem>
          <ak.MenuItem {...styles(option)}>Open folder</ak.MenuItem>
          <ak.MenuItem {...styles(option)} disabled>
            Delete folder
          </ak.MenuItem>
        </ak.Menu>
      </ak.MenuProvider>
    </section>
  );
}

export function ShareMenu() {
  return (
    <ak.Menu gutter={4} {...styles(popover)}>
      <ak.MenuItem {...styles(option)}>Copy link</ak.MenuItem>
      <ak.MenuItem {...styles(option)}>Send email</ak.MenuItem>
    </ak.Menu>
  );
}

interface ExampleProps {
  // The tests pass a component that loads its code later, so that the menu
  // hydrates after its button.
  LazyMenu?: Component;
}

export default function Example({ LazyMenu = ShareMenu }: ExampleProps) {
  return (
    <div class="flex flex-col items-start gap-4 p-4">
      <TaskMenus />
      <InvoiceMenu />
      <ReplacedButtonMenu />
      <FolderMenu />
      <ak.MenuProvider>
        <ak.MenuButton {...styles(popoverDisclosure)}>Share</ak.MenuButton>
        <Loading fallback={null}>
          <LazyMenu />
        </Loading>
      </ak.MenuProvider>
    </div>
  );
}
