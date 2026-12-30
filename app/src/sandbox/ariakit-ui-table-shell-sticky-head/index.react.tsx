import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import {
  Shell,
  ShellFooter,
  ShellMain,
  ShellMainBody,
  ShellMainHeader,
  ShellStart,
} from "@ariakit/ui/components/shell.ariakit.react";
import {
  Table,
  TableCell,
  TableRow,
  TableRowGroup,
} from "@ariakit/ui/components/table.ariakit.react";

const reports = [
  ["Weekly orders", "1,204"],
  ["Refunds by reason", "86"],
  ["New customers", "342"],
  ["Abandoned carts", "519"],
  ["Shipping times", "1,877"],
  ["Gift card balance", "64"],
  ["Inventory alerts", "23"],
  ["Discount codes", "410"],
  ["Returns by product", "97"],
  ["Tax summary", "12"],
  ["Payouts", "58"],
  ["Store traffic", "2,960"],
] as const;

// A table with its own scroller in a Shell with a sticky header and a sticky
// footer. The Shell sets the scrollport insets for content that the page
// scrolls, but this table scrolls its rows itself, so its head and its foot
// stick to the edges of its scroller.
export default function Example() {
  return (
    <Shell>
      <ShellMain>
        <ShellMainHeader $border>
          <ShellStart>
            <Heading $level={5}>Reports</Heading>
          </ShellStart>
        </ShellMainHeader>
        <ShellMainBody>
          <Table
            aria-label="Reports"
            container={{ $border: true, className: "max-h-60" }}
          >
            <TableRowGroup group="head" $sticky="top">
              <TableRow>
                <TableCell $grow>Report</TableCell>
                <TableCell numeric>Views</TableCell>
              </TableRow>
            </TableRowGroup>
            <TableRowGroup>
              {reports.map(([name, views]) => (
                <TableRow key={name}>
                  <TableCell header="row">{name}</TableCell>
                  <TableCell numeric>{views}</TableCell>
                </TableRow>
              ))}
            </TableRowGroup>
            <TableRowGroup group="foot" $sticky="bottom">
              <TableRow>
                <TableCell header="row">Total</TableCell>
                <TableCell numeric>7,652</TableCell>
              </TableRow>
            </TableRowGroup>
          </Table>
        </ShellMainBody>
      </ShellMain>
      <ShellFooter $sticky $p={2}>
        <ShellStart>12 reports</ShellStart>
      </ShellFooter>
    </Shell>
  );
}
