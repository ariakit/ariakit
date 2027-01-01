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
import { useRef, useState } from "react";
import { Range } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { Hidden, Ink, Lines, Span, Tag } from "../marks.react.tsx";
import { getBox, px, useMeasure, useWidth } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

const TOP = 56;
const MIN_WIDTH = 240;
const MAX_WIDTH = 720;

const payments = [
  {
    date: "Nov 28",
    description: "Yearly plan for the design team, with twelve seats",
    amount: "$128.00",
  },
  { date: "Nov 14", description: "Domain renewal", amount: "$14.00" },
  {
    date: "Nov 2",
    description: "Three more seats for the support team",
    amount: "$96.00",
  },
];

export default function ColumnsFigure() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [tableWidth, setTableWidth] = useState(560);
  const width = useWidth(stageRef, 814);
  // A smaller table leaves a phone some widths at which all columns fit.
  const scale = width < 480 ? 0.75 : 1;
  const edge = width < 480 ? 8 : 32;
  const max = Math.min(MAX_WIDTH, Math.floor((width - edge * 2) / scale));
  const value = Math.min(tableWidth, max);

  const drawing = useMeasure(stageRef, (stage) => {
    const container = stage.querySelector(".ui-table-container");
    const scroller = stage.querySelector(".ui-table-scroller");
    const headers = Array.from(stage.querySelectorAll("th"));
    const table = stage.querySelector("table");
    if (!container || !scroller || !table) return null;
    return {
      container: getBox(container, stage),
      table: getBox(table, stage),
      columns: headers.map((header) => getBox(header, stage)),
      hidden: scroller.scrollWidth - scroller.clientWidth,
    };
  });

  const overlay = drawing && (
    <>
      <Lines>
        {drawing.columns.map((column, index) => (
          <Span
            key={index}
            from={column.left}
            to={column.right}
            at={TOP / 2}
            tone={index === 1 ? "space" : "quiet"}
          />
        ))}
        <Hidden
          box={{
            left: drawing.container.right,
            top: drawing.table.top,
            width: drawing.table.right - drawing.container.right,
            height: drawing.table.height,
          }}
        />
      </Lines>
      {drawing.columns.map((column, index) => (
        <Tag
          key={index}
          // The label stays in view when a part of the last column doesn't.
          x={(column.left + Math.min(column.right, width)) / 2}
          y={TOP / 2}
          tone={index === 1 ? "space" : "quiet"}
        >
          {Math.round(column.width / scale)}
        </Tag>
      ))}
    </>
  );
  return (
    <Drawing label="The widths of the columns in a table">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          <div
            style={{
              paddingTop: TOP,
              paddingInline: edge,
              // The rows grow with the font size of the page.
              height: `calc(${TOP + edge}px + ${10.875 * scale}rem)`,
            }}
          >
            <div
              className="origin-top-left"
              style={{ width: value, transform: `scale(${scale})` }}
            >
              <Table
                aria-label="Payments"
                $size="sm"
                $borderInline={false}
                container={{ $border: true }}
              >
                <TableRowGroup group="head">
                  <TableRow>
                    <TableCell $fit>Date</TableCell>
                    <TableCell $grow className="min-w-40">
                      Description
                    </TableCell>
                    <TableCell $fit numeric>
                      Amount
                    </TableCell>
                  </TableRow>
                </TableRowGroup>
                <TableRowGroup>
                  {payments.map((payment) => (
                    <TableRow key={payment.date}>
                      <TableCell $nowrap>{payment.date}</TableCell>
                      <TableCell $truncate>{payment.description}</TableCell>
                      <TableCell numeric>{payment.amount}</TableCell>
                    </TableRow>
                  ))}
                </TableRowGroup>
              </Table>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls>
        <Range
          label="Width of the table"
          min={MIN_WIDTH}
          max={max}
          value={value}
          format={px}
          onChange={setTableWidth}
        />
        <DrawingStatus>
          {drawing && (
            <Result
              description={Math.round((drawing.columns[1]?.width ?? 0) / scale)}
              hidden={drawing.hidden}
            />
          )}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

interface ResultProps {
  /** The width of the column that gives way. */
  description: number;
  /** How much of the table is out of view. */
  hidden: number;
}

/** What happens to the columns at this width. */
function Result({ description, hidden }: ResultProps) {
  const size = <Ink tone="space">{description}px</Ink>;
  if (hidden > 0) {
    return (
      <>
        The description stops at its minimum width, {size}. So the table
        scrolls, and {hidden}px of it are out of view.
      </>
    );
  }
  return (
    <>
      The date and the amount are as wide as their text. The description gets
      the other {size}.
    </>
  );
}
