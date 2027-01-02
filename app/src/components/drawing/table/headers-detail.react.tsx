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
import { cx } from "clava";
import { useRef, useState } from "react";
import type { ComponentProps } from "react";
import { Choice, Switch } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { HeardBar, HeardText } from "../heard.react.tsx";
import { readHeard } from "../heard.ts";
import type { Heard } from "../heard.ts";
import { Ink, Lines, Outline } from "../marks.react.tsx";
import { getBox, useMeasure } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

const members = [
  { name: "Maya", files: 12 },
  { name: "Omar", files: 8 },
  { name: "Priya", files: 5 },
];

const names = members.map(({ name }) => ({ value: name, label: name }));

const longest = {
  headers: [
    { name: "Files", role: "column header", states: ["sorted descending"] },
    { name: "Omar", role: "row header", states: [] },
  ],
  cell: { name: "12", role: "cell", states: [] },
} satisfies HeardGroupProps;

export default function TableHeadersDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState("Omar");
  const [hasRowHeader, setHasRowHeader] = useState(true);
  const [sort, setSort] = useState<"ascending" | "descending">("descending");
  const direction = sort === "ascending" ? 1 : -1;
  const rows = members.toSorted((a, b) => (a.files - b.files) * direction);

  const files = members.find(({ name }) => name === current)?.files;

  const drawing = useMeasure(stageRef, (stage) => {
    const row = stage.querySelector("[data-current]");
    const cell = row?.querySelector("td:last-child");
    const columnHeader = stage.querySelector("[aria-sort]");
    if (!cell || !columnHeader) return null;
    const rowHeader = row?.querySelector("th");
    const headers = rowHeader ? [columnHeader, rowHeader] : [columnHeader];
    return {
      cell: { box: getBox(cell, stage), heard: readHeard(cell) },
      headers: headers.map((header) => ({
        box: getBox(header, stage),
        heard: readHeard(header),
      })),
    };
  });

  return (
    <Drawing label="The headers of a table cell, and what a screen reader reads">
      <DrawingBox>
        <Stage
          ref={stageRef}
          overlay={
            drawing && (
              <Lines>
                {drawing.headers.map(({ box }, index) => (
                  <Outline key={index} box={box} tone="space" />
                ))}
                <Outline box={drawing.cell.box} />
              </Lines>
            )
          }
        >
          <div className="grid grid-cols-[minmax(0,32rem)] justify-center px-2 py-8 sm:px-4">
            <Table aria-label="Files of each member">
              <TableRowGroup group="head">
                <TableRow>
                  <TableCell $grow>Member</TableCell>
                  <TableCell
                    $fit
                    numeric
                    sort={sort}
                    sortButton={{
                      onClick: () =>
                        setSort(
                          sort === "ascending" ? "descending" : "ascending",
                        ),
                    }}
                  >
                    Files
                  </TableCell>
                </TableRow>
              </TableRowGroup>
              <TableRowGroup>
                {rows.map(({ name, files }) => (
                  <TableRow
                    key={name}
                    data-current={name === current || undefined}
                  >
                    <TableCell header={hasRowHeader ? "row" : false}>
                      {name}
                    </TableCell>
                    <TableCell numeric>{files}</TableCell>
                  </TableRow>
                ))}
              </TableRowGroup>
            </Table>
          </div>
        </Stage>
        <HeardBar>
          <div className="grid min-w-0 *:[grid-area:1/1]">
            {/* Room for the longest lines, so the controls stay in place. */}
            <HeardGroup aria-hidden className="invisible" {...longest} />
            {drawing && (
              <HeardGroup
                headers={drawing.headers.map(({ heard }) => heard)}
                cell={drawing.cell.heard}
              />
            )}
          </div>
        </HeardBar>
      </DrawingBox>
      <DrawingControls>
        <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
          <Choice
            label="Row"
            value={current}
            options={names}
            onChange={setCurrent}
          />
          <Switch
            label={`header="row"`}
            checked={hasRowHeader}
            onChange={setHasRowHeader}
          />
        </div>
        <DrawingStatus
          texts={[
            <Result key="both" files={12} hasRowHeader />,
            <Result key="column" files={12} hasRowHeader={false} />,
          ]}
        >
          {drawing && (
            <Result files={files} hasRowHeader={drawing.headers.length > 1} />
          )}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

interface HeardGroupProps extends ComponentProps<"div"> {
  headers: Heard[];
  cell: Heard;
}

/** The lines of the headers and the cell, one below the other on a phone. */
function HeardGroup({ headers, cell, className, ...props }: HeardGroupProps) {
  return (
    <div
      {...props}
      className={cx("flex flex-wrap gap-x-5 max-sm:flex-col", className)}
    >
      {headers.map((heard, index) => (
        <HeardText key={index} heard={heard} quiet />
      ))}
      <HeardText heard={cell} />
    </div>
  );
}

interface ResultProps {
  files?: number;
  hasRowHeader: boolean;
}

function Result({ files, hasRowHeader }: ResultProps) {
  const number = <Ink tone="guide">{files}</Ink>;
  if (!hasRowHeader) {
    return (
      <>
        The column says that {number} is a number of files, but nothing says
        whose files they are.
      </>
    );
  }
  return (
    <>
      The header of the column says what {number} is, and the header of the row
      says whose files they are.
    </>
  );
}
