import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { option } from "@ariakit/ui/styles/option";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";
import { Suspense, useState } from "react";
import type { ComponentType } from "react";

// The id of each menu button includes the current task, so it changes while the
// buttons and the menus stay in the page.
function TaskMenus() {
  const [task, setTask] = useState(1);
  return (
    <div className="flex gap-2">
      <ak.MenuProvider>
        <ak.MenuButton id={`task-${task}-status`} {...popoverDisclosure.jsx()}>
          Status
        </ak.MenuButton>
        <ak.Menu gutter={4} {...popover.jsx()}>
          <ak.MenuItem {...option.jsx()}>Open</ak.MenuItem>
          <ak.MenuItem {...option.jsx()}>Closed</ak.MenuItem>
        </ak.Menu>
      </ak.MenuProvider>
      <ak.MenuProvider>
        <ak.MenuButton
          id={`task-${task}-reviewers`}
          {...popoverDisclosure.jsx()}
        >
          Reviewers
        </ak.MenuButton>
        <ak.Menu
          gutter={4}
          {...popover.jsx()}
          render={(props) => (
            <div {...props} aria-label={`People who review task ${task}`} />
          )}
        >
          <ak.MenuItem {...option.jsx()}>Add</ak.MenuItem>
          <ak.MenuItem {...option.jsx()}>Remove</ak.MenuItem>
        </ak.Menu>
      </ak.MenuProvider>
      <ak.MenuProvider>
        <ak.MenuButton
          id={`task-${task}-priority`}
          {...popoverDisclosure.jsx()}
        >
          Priority
        </ak.MenuButton>
        <ak.Menu
          gutter={4}
          {...popover.jsx()}
          render={(props) => (
            <div
              {...props}
              // The menu sets aria-labelledby only when it finds no label.
              aria-label={props["aria-labelledby"] && "Task priority"}
            />
          )}
        >
          <ak.MenuItem {...option.jsx()}>High</ak.MenuItem>
          <ak.MenuItem {...option.jsx()}>Low</ak.MenuItem>
        </ak.Menu>
      </ak.MenuProvider>
      <ak.Button {...button.jsx()} onClick={() => setTask(task + 1)}>
        Next task
      </ak.Button>
    </div>
  );
}

function InvoiceMenuButton() {
  const [saved, setSaved] = useState(false);
  return (
    <>
      <ak.MenuButton
        id={saved ? "invoice-1-actions" : "invoice-draft-actions"}
        {...popoverDisclosure.jsx()}
      >
        Invoice actions
      </ak.MenuButton>
      <ak.Button {...button.jsx()} onClick={() => setSaved(true)}>
        Save invoice
      </ak.Button>
    </>
  );
}

// Only the component with the menu button renders again when the invoice gets
// its id.
function InvoiceMenu() {
  return (
    <div className="flex gap-2">
      <ak.MenuProvider>
        <InvoiceMenuButton />
        <ak.Menu gutter={4} hideOnInteractOutside={false} {...popover.jsx()}>
          <ak.MenuItem {...option.jsx()}>Send</ak.MenuItem>
          <ak.MenuItem {...option.jsx()}>Print</ak.MenuItem>
        </ak.Menu>
      </ak.MenuProvider>
    </div>
  );
}

// Any element can become the disclosure of an open menu, also one without an
// id.
function ReplacedButtonMenu() {
  const menu = ak.useMenuStore();
  const disclosureElement = ak.useStoreState(menu, "disclosureElement");
  return (
    <div className="flex gap-2">
      <ak.MenuButton
        id="initial-disclosure"
        store={menu}
        {...popoverDisclosure.jsx()}
      >
        Initial disclosure
      </ak.MenuButton>
      <button
        type="button"
        {...button.jsx()}
        onClick={(event) => menu.setDisclosureElement(event.currentTarget)}
      >
        Replacement disclosure
      </button>
      <ak.Menu
        store={menu}
        gutter={4}
        hideOnInteractOutside={false}
        {...popover.jsx()}
      >
        <ak.MenuItem {...option.jsx()}>Edit</ak.MenuItem>
      </ak.Menu>
      <output aria-label="Current disclosure">
        {disclosureElement?.textContent}
      </output>
    </div>
  );
}

export function ShareMenu() {
  return (
    <ak.Menu gutter={4} {...popover.jsx()}>
      <ak.MenuItem {...option.jsx()}>Copy link</ak.MenuItem>
      <ak.MenuItem {...option.jsx()}>Send email</ak.MenuItem>
    </ak.Menu>
  );
}

interface ExampleProps {
  // The tests pass a component that loads its code later, so that the menu
  // hydrates after its button.
  LazyMenu?: ComponentType;
}

export default function Example({ LazyMenu = ShareMenu }: ExampleProps) {
  return (
    <div className="flex flex-col items-start gap-4 p-4">
      <TaskMenus />
      <InvoiceMenu />
      <ReplacedButtonMenu />
      <ak.MenuProvider>
        <ak.MenuButton {...popoverDisclosure.jsx()}>Share</ak.MenuButton>
        <Suspense fallback={null}>
          <LazyMenu />
        </Suspense>
      </ak.MenuProvider>
    </div>
  );
}
