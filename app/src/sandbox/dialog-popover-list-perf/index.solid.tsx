import * as ak from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { dialog } from "@ariakit/ui/styles/dialog";
import { popover } from "@ariakit/ui/styles/popover";
import { createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

const orders = Array.from({ length: 100 }, (_, index) => `Order ${index + 1}`);

interface OrderRowProps {
  order: string;
}

// The popups stay in the DOM while they are closed, which is the default.
function OrderRow({ order }: OrderRowProps) {
  return (
    <li class="flex items-center gap-2">
      <span class="grow">{order}</span>
      <ak.PopoverProvider>
        <ak.PopoverDisclosure {...styles(button)}>Details</ak.PopoverDisclosure>
        <ak.Popover {...styles(popover)}>
          <ak.PopoverHeading>{order} details</ak.PopoverHeading>
          <p>Two items, ready to ship.</p>
          <ak.PopoverDismiss {...styles(button)}>Close</ak.PopoverDismiss>
        </ak.Popover>
      </ak.PopoverProvider>
      <ak.DialogProvider>
        <ak.DialogDisclosure {...styles(button)}>Cancel</ak.DialogDisclosure>
        <ak.Dialog {...styles(dialog)}>
          <ak.DialogHeading>Cancel {order}?</ak.DialogHeading>
          <ak.DialogDescription>You can't undo this.</ak.DialogDescription>
          <ak.DialogDismiss {...styles(button)}>Keep order</ak.DialogDismiss>
        </ak.Dialog>
      </ak.DialogProvider>
    </li>
  );
}

export default function Example() {
  const [open, setOpen] = createSignal(false);
  return (
    <section>
      <ak.Button {...styles(button)} onClick={() => setOpen(true)}>
        Show orders
      </ak.Button>
      {open() && (
        <ul aria-label="Orders">
          {orders.map((order) => (
            <OrderRow order={order} />
          ))}
        </ul>
      )}
    </section>
  );
}
