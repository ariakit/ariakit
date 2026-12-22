import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { dialog } from "@ariakit/ui/styles/dialog";
import { popover } from "@ariakit/ui/styles/popover";
import { useState } from "react";

const orders = Array.from({ length: 100 }, (_, index) => `Order ${index + 1}`);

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

export default function Example() {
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
