import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { option } from "@ariakit/ui/styles/option";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";
import { useState } from "react";

// The id of the menu button includes the current task, so it changes while the
// button and the menu stay in the page.
function TaskMenu() {
  const [task, setTask] = useState(1);
  // TODO: Remove when https://github.com/ariakit/ariakit/issues/9022 is fixed.
  const id = `task-${task}-status`;
  return (
    <div className="flex gap-2">
      <ak.MenuProvider>
        <ak.MenuButton id={id} {...popoverDisclosure.jsx()}>
          Status
        </ak.MenuButton>
        <ak.Menu aria-labelledby={id} gutter={4} {...popover.jsx()}>
          <ak.MenuItem {...option.jsx()}>Open</ak.MenuItem>
          <ak.MenuItem {...option.jsx()}>Closed</ak.MenuItem>
        </ak.Menu>
      </ak.MenuProvider>
      <ak.Button {...button.jsx()} onClick={() => setTask(task + 1)}>
        Next task
      </ak.Button>
    </div>
  );
}

function InvoiceMenu() {
  const [saved, setSaved] = useState(false);
  // TODO: Remove when https://github.com/ariakit/ariakit/issues/9022 is fixed.
  const id = saved ? "invoice-1-actions" : "invoice-draft-actions";
  return (
    <div className="flex gap-2">
      <ak.MenuProvider>
        <ak.MenuButton id={id} {...popoverDisclosure.jsx()}>
          Invoice actions
        </ak.MenuButton>
        <ak.Button {...button.jsx()} onClick={() => setSaved(true)}>
          Save invoice
        </ak.Button>
        <ak.Menu
          aria-labelledby={id}
          gutter={4}
          hideOnInteractOutside={false}
          {...popover.jsx()}
        >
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

export default function Example() {
  return (
    <div className="flex flex-col items-start gap-4 p-4">
      <TaskMenu />
      <InvoiceMenu />
      <ReplacedButtonMenu />
    </div>
  );
}
