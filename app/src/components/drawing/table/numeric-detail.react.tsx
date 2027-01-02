/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  Table,
  TableCell,
  TableRow,
  TableRowGroup,
} from "@ariakit/ui/components/table.ariakit.react";
import { DoDontDrawing } from "../do-dont.react.tsx";

const costs = [
  { item: "Tent", price: "$1,840" },
  { item: "Lamps", price: "$96" },
  { item: "Chairs", price: "$312" },
  { item: "Ice", price: "$8" },
];

interface PartyCostsProps {
  numeric?: boolean;
}

function PartyCosts({ numeric }: PartyCostsProps) {
  return (
    <Table
      aria-label="Costs of the party"
      $size="sm"
      $borderInline={false}
      container={{ $border: true, className: "w-full max-w-64" }}
    >
      <TableRowGroup group="head">
        <TableRow>
          <TableCell $grow>Item</TableCell>
          <TableCell numeric={numeric}>Price</TableCell>
        </TableRow>
      </TableRowGroup>
      <TableRowGroup>
        {costs.map(({ item, price }) => (
          <TableRow key={item}>
            <TableCell header="row">{item}</TableCell>
            <TableCell numeric={numeric}>{price}</TableCell>
          </TableRow>
        ))}
      </TableRowGroup>
    </Table>
  );
}

export default function TableNumericDetail() {
  return (
    <DoDontDrawing
      label="A table with prices at the end of their column, and one with prices at the start"
      do={{
        text: "Line up prices at the end of the column. People see at once which one is larger.",
        children: <PartyCosts numeric />,
      }}
      dont={{
        text: "Start prices where text starts. People have to read each one to compare them.",
        children: <PartyCosts />,
      }}
    />
  );
}
