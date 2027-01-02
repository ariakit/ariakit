/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Badge } from "@ariakit/ui/components/badge.ariakit.react";
import {
  Table,
  TableCell,
  TableRow,
  TableRowGroup,
} from "@ariakit/ui/components/table.ariakit.react";
import { DoDontDrawing } from "../do-dont.react.tsx";

/** The colors of the statuses in the scene where each one has a color. */
const statusLayers = {
  Paid: "success",
  Sent: "brand",
  Overdue: "danger",
  Draft: "warning",
} as const;

interface Invoice {
  client: string;
  status: keyof typeof statusLayers;
}

const invoices: Invoice[] = [
  { client: "Nine Pines", status: "Paid" },
  { client: "Harbor Café", status: "Sent" },
  { client: "Lumen Studio", status: "Overdue" },
  { client: "Tall Tales", status: "Paid" },
  { client: "Green Fork", status: "Draft" },
];

interface InvoicesProps {
  /** Whether each status has a color, and not only the one to act on. */
  allColors?: boolean;
}

function Invoices({ allColors }: InvoicesProps) {
  return (
    <Table
      aria-label="Invoices"
      $size="sm"
      $borderInline={false}
      container={{ $border: true, className: "w-full max-w-72" }}
    >
      <TableRowGroup group="head">
        <TableRow>
          <TableCell $grow>Client</TableCell>
          <TableCell>Status</TableCell>
        </TableRow>
      </TableRowGroup>
      <TableRowGroup>
        {invoices.map(({ client, status }) => (
          <TableRow key={client}>
            <TableCell header="row">{client}</TableCell>
            <TableCell>
              <Badge
                $layer={
                  allColors || status === "Overdue"
                    ? statusLayers[status]
                    : undefined
                }
              >
                {status}
              </Badge>
            </TableCell>
          </TableRow>
        ))}
      </TableRowGroup>
    </Table>
  );
}

export default function BadgeStatusDetail() {
  return (
    <DoDontDrawing
      label="Invoices with a color only on the overdue one, and with a color on each status"
      do={{
        text: "Color only the status that needs attention. People see it at once.",
        children: <Invoices />,
      }}
      dont={{
        text: "Give each status a color. When all of them stand out, none does.",
        children: <Invoices allColors />,
      }}
    />
  );
}
