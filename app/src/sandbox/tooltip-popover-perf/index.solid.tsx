import * as ak from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { popover } from "@ariakit/ui/styles/popover";
import { tooltip } from "@ariakit/ui/styles/tooltip";
import { createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

const orders = Array.from({ length: 200 }, (_, index) => ({
  id: index + 1,
  customer: `Customer ${index + 1}`,
  total: `$${(index + 1) * 5}.00`,
}));

const actions = [
  { label: "Edit", icon: "✎" },
  { label: "Duplicate", icon: "⧉" },
  { label: "Archive", icon: "⤓" },
];

interface OrderRowProps {
  order: (typeof orders)[number];
}

function OrderRow({ order }: OrderRowProps) {
  return (
    <tr>
      <td>Order {order.id}</td>
      <td>{order.customer}</td>
      <td>
        <ak.PopoverProvider>
          <ak.PopoverDisclosure {...styles(button)}>
            Details
          </ak.PopoverDisclosure>
          <ak.Popover {...styles(popover, { class: "p-4" })}>
            <ak.PopoverArrow />
            <ak.PopoverHeading>Order {order.id}</ak.PopoverHeading>
            <p>Total: {order.total}</p>
            <ak.PopoverDismiss {...styles(button)}>Close</ak.PopoverDismiss>
          </ak.Popover>
        </ak.PopoverProvider>
      </td>
      <td>
        <div class="flex gap-1">
          {actions.map((action) => (
            <ak.TooltipAnchor<typeof ak.Button<"button">>
              data-tooltip={action.label}
              render={(props) => (
                <ak.Button
                  {...props}
                  aria-label={`${action.label} order ${order.id}`}
                  {...styles(button)}
                />
              )}
            >
              {action.icon}
            </ak.TooltipAnchor>
          ))}
        </div>
      </td>
    </tr>
  );
}

function ActionTooltip() {
  const store = ak.useTooltipContext();
  const anchorElement = ak.useStoreState(store, "anchorElement");

  return (
    <ak.Tooltip {...styles(tooltip)}>
      {anchorElement()?.dataset.tooltip}
    </ak.Tooltip>
  );
}

function Orders() {
  return (
    <ak.TooltipProvider>
      <table class="w-full text-start" aria-label="Orders">
        <thead>
          <tr>
            <th>Order</th>
            <th>Customer</th>
            <th>Details</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => (
            <OrderRow order={order} />
          ))}
        </tbody>
      </table>
      <ActionTooltip />
    </ak.TooltipProvider>
  );
}

export default function Example() {
  const [showOrders, setShowOrders] = createSignal(false);

  return (
    <div class="flex w-3xl flex-col gap-4 p-4">
      <ak.Button {...styles(button)} onClick={() => setShowOrders(true)}>
        Show orders
      </ak.Button>
      {showOrders() && <Orders />}
    </div>
  );
}
