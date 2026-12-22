import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { dialog } from "@ariakit/ui/styles/dialog";
import { popover } from "@ariakit/ui/styles/popover";
import { useState } from "react";

const orders = Array.from({ length: 100 }, (_, index) => `Order ${index + 1}`);

const entries = Array.from(
  { length: 2000 },
  (_, index) => `Log entry ${index + 1}`,
);

const clauses = Array.from(
  { length: 1000 },
  (_, index) => `Clause ${index + 1}`,
);

interface OrderRowProps {
  order: string;
}

// The popups stay in the DOM while they are closed, which is the default.
function OrderRow({ order }: OrderRowProps) {
  return (
    <li className="flex items-center gap-2">
      <span className="grow">{order}</span>
      <ak.PopoverProvider>
        <ak.PopoverDisclosure {...button.jsx()}>Details</ak.PopoverDisclosure>
        <ak.Popover {...popover.jsx()}>
          <ak.PopoverHeading>{order} details</ak.PopoverHeading>
          <p>Two items, ready to ship.</p>
          <ak.PopoverDismiss {...button.jsx()}>Close</ak.PopoverDismiss>
        </ak.Popover>
      </ak.PopoverProvider>
      <ak.DialogProvider>
        <ak.DialogDisclosure {...button.jsx()}>Cancel</ak.DialogDisclosure>
        <ak.Dialog {...dialog.jsx()}>
          <ak.DialogHeading>Cancel {order}?</ak.DialogHeading>
          <ak.DialogDescription>You can't undo this.</ak.DialogDescription>
          <ak.DialogDismiss {...button.jsx()}>Keep order</ak.DialogDismiss>
        </ak.Dialog>
      </ak.DialogProvider>
    </li>
  );
}

function Orders() {
  const [open, setOpen] = useState(false);
  return (
    <section>
      <ak.Button {...button.jsx()} onClick={() => setOpen(true)}>
        Show orders
      </ak.Button>
      {open && (
        <ul aria-label="Orders">
          {orders.map((order) => (
            <OrderRow key={order} order={order} />
          ))}
        </ul>
      )}
    </section>
  );
}

// The popover is next to every entry, so it marks each of them when it opens.
function ActivityLog() {
  return (
    <section>
      <ak.PopoverProvider>
        <ak.PopoverDisclosure {...button.jsx()}>Filter</ak.PopoverDisclosure>
        <ak.Popover {...popover.jsx()} unmountOnHide>
          <ak.PopoverHeading>Filter entries</ak.PopoverHeading>
          <ak.PopoverDismiss {...button.jsx()}>Done</ak.PopoverDismiss>
        </ak.Popover>
      </ak.PopoverProvider>
      {entries.map((entry) => (
        <p key={entry}>{entry}</p>
      ))}
    </section>
  );
}

// The dialog stays in the DOM while it's closed, which is the default.
function Terms() {
  return (
    <ak.DialogProvider>
      <ak.DialogDisclosure {...button.jsx()}>Read terms</ak.DialogDisclosure>
      <ak.Dialog {...dialog.jsx()}>
        <ak.DialogHeading>Terms</ak.DialogHeading>
        <ak.DialogDismiss {...button.jsx()}>Accept</ak.DialogDismiss>
        {clauses.map((clause) => (
          <section key={clause}>
            <h2>{clause}</h2>
            <p>You keep the rights to the content that you create.</p>
          </section>
        ))}
      </ak.Dialog>
    </ak.DialogProvider>
  );
}

export default function Example() {
  return (
    <div className="flex flex-col gap-4">
      <Terms />
      <Orders />
      <ActivityLog />
    </div>
  );
}
