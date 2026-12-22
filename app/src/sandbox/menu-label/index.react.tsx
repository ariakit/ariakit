import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { option } from "@ariakit/ui/styles/option";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";
import { useState } from "react";

// The id of the menu button includes the current task, so it changes while the
// menu stays in the page.
function TaskMenu() {
  const [task, setTask] = useState(1);
  return (
    <div className="flex items-start gap-2 p-4">
      <ak.MenuProvider>
        <ak.MenuButton id={`task-${task}-status`} {...popoverDisclosure.jsx()}>
          Status
        </ak.MenuButton>
        <ak.Menu gutter={4} {...popover.jsx({ className: "text-sm" })}>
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

// Any element can become the disclosure of an open menu, also one without an
// id.
function ReplacedButtonMenu() {
  const menu = ak.useMenuStore();
  const disclosureElement = ak.useStoreState(menu, "disclosureElement");

  return (
    <>
      <ak.MenuButton id="initial-disclosure" store={menu} className="ak-button">
        Initial disclosure
      </ak.MenuButton>
      <button
        type="button"
        className="ak-button"
        onClick={(event) => menu.setDisclosureElement(event.currentTarget)}
      >
        Replacement disclosure
      </button>
      <ak.Menu store={menu} hideOnInteractOutside={false} className="ak-menu">
        <ak.MenuItem className="ak-menu-item">Edit</ak.MenuItem>
      </ak.Menu>
      <output aria-label="Current disclosure">
        {disclosureElement?.textContent}
      </output>
    </>
  );
}

export default function Example() {
  return (
    <>
      <TaskMenu />
      <ReplacedButtonMenu />
    </>
  );
}
