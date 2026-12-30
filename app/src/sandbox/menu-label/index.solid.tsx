import * as ak from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { option } from "@ariakit/ui/styles/option";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";
import type { Component } from "solid-js";
import { createSignal, Loading } from "solid-js";

// The id of each menu button includes the current task, so it changes while the
// buttons and the menus stay in the page.
function TaskMenus() {
  const [task, setTask] = createSignal(1);
  return (
    <div class="flex gap-2">
      <ak.MenuProvider>
        <ak.MenuButton
          id={`task-${task()}-status`}
          {...popoverDisclosure.html()}
        >
          Status
        </ak.MenuButton>
        <ak.Menu gutter={4} {...popover.html()}>
          <ak.MenuItem {...option.html()}>Open</ak.MenuItem>
          <ak.MenuItem {...option.html()}>Closed</ak.MenuItem>
        </ak.Menu>
      </ak.MenuProvider>
      <ak.MenuProvider>
        <ak.MenuButton
          id={`task-${task()}-reviewers`}
          {...popoverDisclosure.html()}
        >
          Reviewers
        </ak.MenuButton>
        <ak.Menu
          gutter={4}
          {...popover.html()}
          render={(props) => (
            <div {...props} aria-label={`People who review task ${task()}`} />
          )}
        >
          <ak.MenuItem {...option.html()}>Add</ak.MenuItem>
          <ak.MenuItem {...option.html()}>Remove</ak.MenuItem>
        </ak.Menu>
      </ak.MenuProvider>
      <ak.MenuProvider>
        <ak.MenuButton
          id={`task-${task()}-priority`}
          {...popoverDisclosure.html()}
        >
          Priority
        </ak.MenuButton>
        <ak.Menu
          gutter={4}
          {...popover.html()}
          render={(props) => (
            <div
              {...props}
              // The menu sets aria-labelledby only when it finds no label.
              aria-label={props["aria-labelledby"] && "Task priority"}
            />
          )}
        >
          <ak.MenuItem {...option.html()}>High</ak.MenuItem>
          <ak.MenuItem {...option.html()}>Low</ak.MenuItem>
        </ak.Menu>
      </ak.MenuProvider>
      <ak.Button {...button.html()} onClick={() => setTask(task() + 1)}>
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
        {...popoverDisclosure.html()}
      >
        Invoice actions
      </ak.MenuButton>
      <ak.Button {...button.html()} onClick={() => setSaved(true)}>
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
        <ak.Menu gutter={4} hideOnInteractOutside={false} {...popover.html()}>
          <ak.MenuItem {...option.html()}>Send</ak.MenuItem>
          <ak.MenuItem {...option.html()}>Print</ak.MenuItem>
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
        {...popoverDisclosure.html()}
      >
        Initial disclosure
      </ak.MenuButton>
      <button
        type="button"
        {...button.html()}
        onClick={(event) => menu.setDisclosureElement(event.currentTarget)}
      >
        Replacement disclosure
      </button>
      <ak.Menu
        store={menu}
        gutter={4}
        hideOnInteractOutside={false}
        {...popover.html()}
      >
        <ak.MenuItem {...option.html()}>Edit</ak.MenuItem>
      </ak.Menu>
      <output aria-label="Current disclosure">
        {disclosureElement()?.textContent}
      </output>
    </div>
  );
}

export function ShareMenu() {
  return (
    <ak.Menu gutter={4} {...popover.html()}>
      <ak.MenuItem {...option.html()}>Copy link</ak.MenuItem>
      <ak.MenuItem {...option.html()}>Send email</ak.MenuItem>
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
      <ak.MenuProvider>
        <ak.MenuButton {...popoverDisclosure.html()}>Share</ak.MenuButton>
        <Loading fallback={null}>
          <LazyMenu />
        </Loading>
      </ak.MenuProvider>
    </div>
  );
}
