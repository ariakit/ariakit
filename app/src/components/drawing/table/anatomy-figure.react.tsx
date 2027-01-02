/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Avatar } from "@ariakit/ui/components/avatar.ariakit.react";
import type * as ui from "@ariakit/ui/components/table.ariakit.react";
import {
  Table,
  TableCell,
  TableCellContent,
  TableCellFrame,
  TableCellSlot,
  TableCellText,
  TableContainer,
  TableRow,
  TableRowGroup,
  TableSortButton,
} from "@ariakit/ui/components/table.ariakit.react";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ui>[] = [
  {
    name: "Table",
    side: "start",
    at: 0.9,
    text: "The table. It adds the container, and an area that scrolls when the table is too wide.",
    props: [
      { name: "caption", text: "A visible name for the table." },
      { name: "rows", text: "The data, in place of the parts below." },
      { name: "$p", text: "The padding of all cells." },
      { name: "container", text: "Props for the TableContainer." },
    ],
  },
  {
    name: "TableContainer",
    side: "end",
    at: 0.95,
    text: "The frame around the table, which doesn’t scroll.",
    props: [
      { name: "$border", text: "Draws the line around the table." },
      { name: "$rounded", text: "The corners." },
    ],
  },
  {
    name: "TableRowGroup",
    side: "start",
    at: 0.3,
    text: "The head, the body, or the foot.",
    props: [
      { name: "group", text: "Which one it is. Without it, the body." },
      { name: "$sticky", text: "Keeps the head in view." },
    ],
  },
  {
    name: "TableSortButton",
    side: "end",
    text: "Fills a header cell. A cell adds it when it has a sort prop.",
    props: [{ name: "onClick", text: "Your code sorts the data here." }],
  },
  {
    name: "TableRow",
    side: "end",
    at: 0.2,
    text: "A row of cells.",
    props: [
      { name: "selected", text: "Marks a row that people can select." },
      { name: "$hover", text: "Tints the row under the pointer." },
    ],
  },
  {
    name: "TableCell",
    side: "end",
    at: 0.7,
    text: "A cell. In the head, it’s a header cell.",
    props: [
      { name: "header", text: "Makes it the header of its row or column." },
      { name: "numeric", text: "Lines up numbers at the end." },
      { name: "sort", text: "Shows the order, and adds the sort button." },
      { name: "$fit", text: "Makes the column as wide as its content." },
      { name: "$grow", text: "Gives the column the free space." },
    ],
  },
  {
    name: "TableCellSlot",
    side: "start",
    text: "A picture, an icon, or a badge beside the text. Put both in a TableCellFrame.",
    props: [{ name: "$rowSpan", text: "How many lines it’s beside." }],
  },
  {
    name: "TableCellContent",
    side: "top",
    text: "Stacks the lines of text beside a slot.",
  },
];

const members = [
  { name: "Maya Chen", team: "Design", files: 12 },
  { name: "Leo Park", team: "Sales", files: 8 },
];

export default function TableAnatomyFigure() {
  return (
    <Anatomy
      label="The parts of a table"
      parts={parts}
      defaultPart="TableCell"
      width={304}
    >
      <Table
        data-part="Table"
        aria-label="Members"
        $borderInline={false}
        // With less space in the cells, the table fits on a phone.
        $p={2}
        container={<TableContainer data-part="TableContainer" $border />}
      >
        <TableRowGroup data-part="TableRowGroup" group="head">
          <TableRow>
            <TableCell $grow>Name</TableCell>
            <TableCell
              numeric
              sort="descending"
              sortButton={<TableSortButton data-part="TableSortButton" />}
            >
              Files
            </TableCell>
          </TableRow>
        </TableRowGroup>
        <TableRowGroup>
          {members.map((member, index) => {
            const getName = (name: string) => (index === 0 ? name : undefined);
            return (
              <TableRow key={member.name} data-part={getName("TableRow")}>
                <TableCell header="row">
                  <TableCellFrame>
                    <TableCellSlot
                      data-part={getName("TableCellSlot")}
                      $kind="box"
                      $size="sm"
                      $rowSpan={2}
                    >
                      <Avatar $size={6} $layer="brand">
                        {member.name.slice(0, 1)}
                      </Avatar>
                    </TableCellSlot>
                    <TableCellContent data-part={getName("TableCellContent")}>
                      <TableCellText $weight="medium">
                        {member.name}
                      </TableCellText>
                      <TableCellText $size="sm" $ink={70} $weight="normal">
                        {member.team}
                      </TableCellText>
                    </TableCellContent>
                  </TableCellFrame>
                </TableCell>
                <TableCell numeric data-part={getName("TableCell")}>
                  {member.files}
                </TableCell>
              </TableRow>
            );
          })}
        </TableRowGroup>
      </Table>
    </Anatomy>
  );
}
