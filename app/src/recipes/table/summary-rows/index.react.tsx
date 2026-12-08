import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Table,
  TableCell,
  TableCellContent,
  TableCellText,
  TableRow,
  TableRowGroup,
} from "@ariakit/ui/components/table.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";

// The foot holds the subtotal, the tax, and the total under the amount column,
// with row headers that span the other columns.
export default function Example() {
  const subtotal = items.reduce(
    (sum, item) => sum + item.quantity * item.price,
    0,
  );
  const tax = Math.round(subtotal * 0.08);
  const total = subtotal + tax;
  return (
    <Frame
      $layer
      $border
      $rounded="2xl"
      $p={6}
      className="grid w-2xl max-w-full gap-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Text $size="sm" $ink={70} render={<p />}>
            Invoice
          </Text>
          <Text $size="xl" $weight="semibold" render={<p />}>
            INV-2048
          </Text>
        </div>
        <dl className="grid grid-cols-[auto_auto] gap-x-4 text-sm">
          <Text $ink={70} render={<dt />}>
            Issued
          </Text>
          <dd className="text-end">Dec 1, 2026</dd>
          <Text $ink={70} render={<dt />}>
            Due
          </Text>
          <dd className="text-end">Dec 31, 2026</dd>
        </dl>
      </div>
      <Table
        aria-label="Invoice items"
        $borderBlock
        // The edge cells line up with the text above the table.
        $gutter="none"
      >
        <TableRowGroup group="head">
          <TableRow>
            <TableCell $grow>Item</TableCell>
            <TableCell numeric>Qty</TableCell>
            <TableCell numeric>Price</TableCell>
            <TableCell numeric>Amount</TableCell>
          </TableRow>
        </TableRowGroup>
        <TableRowGroup>
          {items.map((item) => (
            <TableRow key={item.name} $hover={false}>
              <TableCell header="row">
                <TableCellContent>
                  <TableCellText $weight="medium">{item.name}</TableCellText>
                  <TableCellText $size="sm" $ink={70} $weight="normal">
                    {item.description}
                  </TableCellText>
                </TableCellContent>
              </TableCell>
              <TableCell numeric>{item.quantity}</TableCell>
              <TableCell numeric>{formatAmount(item.price)}</TableCell>
              <TableCell numeric>
                {formatAmount(item.quantity * item.price)}
              </TableCell>
            </TableRow>
          ))}
        </TableRowGroup>
        <TableRowGroup group="foot">
          <SummaryRow label="Subtotal" value={subtotal} />
          <SummaryRow label="Tax (8%)" value={tax} />
          <TableRow $hover={false}>
            <TableCell header="row" colSpan={3} $size="md">
              <TableCellText className="text-end">Total due</TableCellText>
            </TableCell>
            <TableCell numeric $size="md" $weight="semibold">
              {formatAmount(total)}
            </TableCell>
          </TableRow>
        </TableRowGroup>
      </Table>
    </Frame>
  );
}

function SummaryRow({ label, value }: { label: string; value: number }) {
  return (
    <TableRow $hover={false}>
      <TableCell header="row" colSpan={3} $ink={70} $weight="normal">
        {/* A header cell aligns to the start, so the label aligns itself. */}
        <TableCellText className="text-end">{label}</TableCellText>
      </TableCell>
      <TableCell numeric>{formatAmount(value)}</TableCell>
    </TableRow>
  );
}

const amountFormat = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

function formatAmount(cents: number) {
  return amountFormat.format(cents / 100);
}

const items = [
  {
    name: "Business plan",
    description: "12 seats, Dec 1 to Dec 31",
    quantity: 12,
    price: 2400,
  },
  {
    name: "Extra storage",
    description: "100 GB block",
    quantity: 2,
    price: 1500,
  },
  {
    name: "Priority support",
    description: "Monthly add-on",
    quantity: 1,
    price: 9900,
  },
];
